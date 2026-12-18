import { ImageResponse } from "next/og";

const SIZES = new Set([180, 192, 512]);

export async function GET(
  _req: Request,
  { params }: { params: { size: string } }
) {
  const requested = Number(params.size);
  const size = SIZES.has(requested) ? requested : 192;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#16a34a",
          color: "#ffffff",
          fontSize: size * 0.55,
          fontWeight: 700,
        }}
      >
        H
      </div>
    ),
    { width: size, height: size }
  );
}