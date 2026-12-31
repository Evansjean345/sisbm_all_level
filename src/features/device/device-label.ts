import type { Device } from "@/types/device";

/** Libellé d'un tracker dont l'IMEI peut manquer (IMEI facultatif depuis la migration 055 de l'API). */
export const NO_IMEI_LABEL = "Sans IMEI";

/**
 * Identifiant à afficher pour un tracker : l'IMEI, sinon l'ident flespi, sinon
 * le numéro de série, sinon « Sans IMEI ».
 */
export function deviceLabel(
  device:
    | Partial<Pick<Device, "flespiIdent" | "serialNumber">>
    | null
    | undefined,
): string {
  // Une chaîne vide compte comme absente.
  return (
    [device?.flespiIdent, device?.serialNumber].find((v) => Boolean(v)) ??
    NO_IMEI_LABEL
  );
}
