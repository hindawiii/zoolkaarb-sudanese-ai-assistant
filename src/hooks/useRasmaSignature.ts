import { useEffect, useState } from "react";
import { addZoolWatermark, DEFAULT_SIGNATURE, type SignatureOptions } from "@/lib/watermark";

function useSignedImage(source: string | null, options: SignatureOptions) {
  const [result, setResult] = useState<{ source: string; key: string; image: string } | null>(null);
  const [error, setError] = useState(false);
  const key = `${options.enabled}:${options.corner}`;
  useEffect(() => {
    let active = true;
    setError(false);
    if (source) addZoolWatermark(source, options).then(image => {
      if (active) setResult({ source, key, image });
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [source, key, options.enabled, options.corner]);
  return { image: result?.source === source && result?.key === key ? result.image : null, error };
}

export function useRasmaSignature(output: string | null, pending: string | null = null) {
  const [options, setOptions] = useState<SignatureOptions>(DEFAULT_SIGNATURE);
  const signed = useSignedImage(output, options);
  const preview = useSignedImage(pending, options);
  return { signatureOptions: options, setSignatureOptions: setOptions,
    signedOutput: signed.image, signedPendingOutput: preview.image,
    signatureError: signed.error || preview.error };
}