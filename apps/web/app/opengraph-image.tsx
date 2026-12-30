import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export const alt =
  "LoreForge — Mesa Virtual e Quadro de Investigação para Ordem Paranormal RPG";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#080709",
          color: "#f0e7d5",
          padding: "56px 64px",
          border: "12px solid #1d1718",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              border: "2px solid #8f1d18",
              backgroundColor: "#14100e",
              padding: "8px 18px",
              fontSize: 20,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "#e55c4f",
              fontWeight: 700,
            }}
          >
            ARQUIVO RESERVADO · CASO ABERTO
          </div>
          <div
            style={{
              fontSize: 18,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#b5a894",
            }}
          >
            ORDEM PARANORMAL RPG 1.3
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            backgroundColor: "#14100e",
            border: "2px solid #766758",
            padding: "44px 48px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 84,
              fontWeight: 800,
              letterSpacing: "-0.02em",
              lineHeight: 1,
            }}
          >
            <span>Lore</span>
            <span style={{ color: "#e55c4f" }}>Forge</span>
          </div>
          <div
            style={{
              fontSize: 30,
              lineHeight: 1.35,
              color: "#b5a894",
              maxWidth: "920px",
            }}
          >
            Quadro de Investigação, fichas validadas, pistas e sessão ao vivo
            para suas campanhas de horror paranormal.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 18,
            color: "#b5a894",
          }}
        >
          <span>DOSSIÊ CONFIDENCIAL · MESA DE EVIDÊNCIAS</span>
          <span style={{ color: "#e5b023" }}>VTT NÃO OFICIAL</span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
