declare module "qrcode" {
  type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";

  interface QRCodeModules {
    /** 不含 quiet zone 的模块边长 */
    size: number;
    data: Uint8Array;
  }

  interface QRCodeObject {
    modules: QRCodeModules;
  }

  const QRCode: {
    create(
      text: string,
      options?: { errorCorrectionLevel?: ErrorCorrectionLevel },
    ): QRCodeObject;
  };

  export default QRCode;
}
