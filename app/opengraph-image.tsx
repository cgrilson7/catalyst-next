import { ImageResponse } from "next/og";

export const runtime = "edge";

export const alt =
  "Catalyst Data Science. Apps for web, iOS, and Android, and the data systems behind them.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#ffd23f",
          color: "#1f1a2b",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", fontSize: "36px" }}>Catalyst Data Science</div>
        <div style={{ display: "flex", fontSize: "72px", lineHeight: 1.12, maxWidth: "1040px" }}>
          Apps for web, iOS, and Android, and the data systems behind them.
        </div>
      </div>
    ),
    size,
  );
}
