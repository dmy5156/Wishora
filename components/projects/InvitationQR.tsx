import { QRCodeSVG, QRCodeCanvas } from "qrcode.react";
import { useRef, useState } from "react";
import styles from "./publish.module.css";

export default function InvitationQR({ url }: { url: string }) {
  const vector = useRef<SVGSVGElement>(null);
  const raster = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState(false);
  const options = {
    value: url,
    level: "M" as const,
    marginSize: 4,
    size: 1024,
  };
  function download(format: "png" | "svg") {
    try {
      const link = document.createElement("a");
      link.download = "invitation-qr." + format;
      if (format === "png") {
        if (!raster.current) throw new Error("Missing canvas");
        link.href = raster.current.toDataURL("image/png");
      } else {
        if (!vector.current) throw new Error("Missing SVG");
        link.href =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(
            new XMLSerializer().serializeToString(vector.current),
          );
      }
      link.click();
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <div className={styles.qr}>
      <QRCodeSVG
        {...options}
        ref={vector}
        role="img"
        title="Invitation QR code"
        aria-label="Invitation QR code"
      />
      <QRCodeCanvas {...options} ref={raster} hidden aria-hidden />
      <div>
        <button onClick={() => download("png")}>Download PNG</button>
        <button onClick={() => download("svg")}>Download SVG</button>
      </div>
      {error && (
        <p role="alert">
          Could not download the QR code. Copy the link instead.
        </p>
      )}
    </div>
  );
}
