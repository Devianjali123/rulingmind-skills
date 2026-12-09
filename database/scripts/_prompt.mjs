// Terminal prompts for the command-line scripts, without readline internals.
//
// - Interactive terminal (stdin is a TTY, including the VS Code terminal on
//   Windows): reads key presses in raw mode. Every prompt is printed, ordinary
//   answers are echoed, hidden answers (passwords) are not. Backspace works;
//   Ctrl+C cancels.
// - Piped input (CI/tests): reads one line per question. Hidden input cannot be
//   masked here, so a note is printed if the output is a terminal.

export class PromptCancelled extends Error {
  constructor() {
    super("Cancelled");
    this.name = "PromptCancelled";
  }
}

// Arrow keys, Home/End, function keys and similar arrive as escape sequences.
const ESCAPE_SEQUENCE = /\u001b(?:\[[0-9;?]*[ -/]*[@-~]|O.|.)?/g;

export function createPrompter(input = process.stdin, output = process.stdout) {
  return input.isTTY && typeof input.setRawMode === "function" ? ttyPrompter(input, output) : linePrompter(input, output);
}

function ttyPrompter(input, output) {
  return {
    ask(question, { hidden = false } = {}) {
      return new Promise((resolve, reject) => {
        let answer = [];
        const finish = (err) => {
          input.off("data", onData);
          input.setRawMode(false);
          input.pause();
          output.write("\n");
          if (err) reject(err);
          else resolve(answer.join(""));
        };
        const onData = (chunk) => {
          for (const ch of String(chunk).replace(ESCAPE_SEQUENCE, "")) {
            if (ch === "\r" || ch === "\n") return finish();
            if (ch === "\u0003") return finish(new PromptCancelled()); // Ctrl+C
            if (ch === "\u0004" || ch === "\u001a") {
              // Ctrl+D / Ctrl+Z on an empty line cancels
              if (answer.length === 0) return finish(new PromptCancelled());
              continue;
            }
            if (ch === "\u007f" || ch === "\b") {
              if (answer.length) {
                answer.pop();
                if (!hidden) output.write("\b \b");
              }
              continue;
            }
            if (ch < " ") continue; // other control characters
            answer.push(ch);
            if (!hidden) output.write(ch);
          }
        };
        output.write(question);
        input.setEncoding("utf8");
        input.setRawMode(true);
        input.on("data", onData);
        input.resume();
      });
    },
    close() {},
  };
}

function linePrompter(input, output) {
  const lines = [];
  const waiting = [];
  let ended = false;
  let buffer = "";
  const push = (line) => (waiting.length ? waiting.shift()(line) : lines.push(line));
  const onData = (chunk) => {
    buffer += String(chunk);
    let i;
    while ((i = buffer.indexOf("\n")) !== -1) {
      push(buffer.slice(0, i).replace(/\r$/, ""));
      buffer = buffer.slice(i + 1);
    }
  };
  const onEnd = () => {
    if (buffer) push(buffer.replace(/\r$/, ""));
    buffer = "";
    ended = true;
    while (waiting.length) waiting.shift()(null);
  };
  input.setEncoding?.("utf8");
  input.on("data", onData);
  input.on("end", onEnd);
  return {
    /** Resolves to the next line, or null once the input has ended. */
    ask(question, { hidden = false } = {}) {
      output.write(question);
      if (hidden && output.isTTY) output.write("(input is not a terminal, so typing will be visible) ");
      if (lines.length) return Promise.resolve(lines.shift());
      if (ended) return Promise.resolve(null);
      return new Promise((resolve) => waiting.push(resolve));
    },
    close() {
      input.off("data", onData);
      input.off("end", onEnd);
      input.pause?.();
    },
  };
}
