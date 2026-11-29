import { ImageResponse } from "next/og";

// The picture shown when a link to the site is pasted into Slack, LinkedIn or a text.
export const alt = "Roadwren: fleet telematics for delivery and service fleets. A fictional demo project.";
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
          padding: 72,
          background: "linear-gradient(135deg, #0b1a17 55%, #14382f)",
          color: "#f1f6f4",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 700 }}>
          <div style={{ width: 56, height: 20, borderRadius: 10, background: "#4cc29a" }} />
          Roadwren
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
            <span>Know where every vehicle is,</span>
            <span style={{ color: "#4cc29a" }}>and how it is driven</span>
          </div>
          <div style={{ fontSize: 30, color: "#a5b8b1" }}>
            Fleet telematics for delivery and service fleets. A fictional demo project.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
