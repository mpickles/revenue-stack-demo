import { ImageResponse } from "next/og";

// The home screen icon on phones: the lane marking from the wordmark.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b1a17",
        }}
      >
        <div style={{ width: 104, height: 34, borderRadius: 17, background: "#4cc29a" }} />
      </div>
    ),
    size,
  );
}
