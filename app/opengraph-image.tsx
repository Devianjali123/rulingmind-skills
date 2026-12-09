import { ImageResponse } from "next/og";
import { SITE } from "@/utils/constants";

/**
 * Default social sharing image (1200×630), generated at build time from the
 * brand colours and approved copy. Replace with the approved artwork when
 * the logo pack is supplied (docs/SETUP-INPUTS.md).
 */
export const alt = `${SITE.name}: ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          color: "white",
          backgroundColor: "#0a1834",
          backgroundImage: "radial-gradient(circle at 85% 0%, rgba(58,110,232,0.55), transparent 55%), radial-gradient(circle at 0% 100%, rgba(196,154,66,0.25), transparent 50%)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: 6 }}>RULINGMIND</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 10 }}>
            <div style={{ width: 48, height: 3, backgroundColor: "#c49a42", marginRight: 16 }} />
            <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: 10, color: "#dfbd76" }}>SKILLS</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 940 }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.08 }}>Build practical skills for the work ahead.</div>
          <div style={{ fontSize: 28, marginTop: 24, color: "#d8e0ee", lineHeight: 1.4 }}>{SITE.description}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", fontSize: 24, color: "#dfbd76", fontWeight: 600 }}>
          <div style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: "#c49a42", marginRight: 14 }} />
          {SITE.tagline}
        </div>
      </div>
    ),
    { ...size }
  );
}
