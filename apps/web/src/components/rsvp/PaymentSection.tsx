import React, { useState, useEffect, useCallback, useRef } from "react";
import { formatNzd } from "../../lib/cardProcessingFee";
import { SITE_BANK_ACCOUNT_NAME, SITE_BANK_ACCOUNT_NUMBER } from "../../lib/bankTransferDetails";
import { showSiteToast } from "../SiteToast";

/**
 * Payment choice for a paid event: card (Stripe) or bank transfer with a screenshot. The prices
 * shown here are for the person only; the API works out what is actually charged.
 */

const PaymentProofDropZone: React.FC<{
  disabled: boolean;
  file: File | null;
  onFile: (file: File | null) => void;
  onValidationError: (msg: string) => void;
}> = ({ disabled, file, onFile, onValidationError }) => {
  const [dragOver, setDragOver] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleFile = useCallback(
    (next: File) => {
      if (!next.type.startsWith("image/")) {
        onValidationError("Only image files are supported.");
        return;
      }
      onFile(next);
    },
    [onFile, onValidationError],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragOver(false);
      if (disabled) return;
      const f = e.dataTransfer.files[0];
      if (f) handleFile(f);
    },
    [disabled, handleFile],
  );

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
    e.target.value = "";
  };

  return (
    <div className="mb-0">
      <div
        className={`pixel-input w-full flex flex-col items-center justify-center gap-3 transition-colors ${
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
        } ${dragOver ? "opacity-70" : ""}`}
        style={{ minHeight: "120px", borderStyle: "dashed", padding: "16px" }}
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        {file && previewUrl ? (
          <>
            <img
              src={previewUrl}
              alt="Payment confirmation preview"
              className="max-h-32 max-w-full object-contain"
              style={{ imageRendering: "auto" }}
            />
            <p className="font-rethink text-xs text-white/50 md:hidden">Click to replace</p>
            <p className="font-rethink text-xs text-white/50 hidden md:block">
              Click or drop to replace
            </p>
          </>
        ) : (
          <>
            <p className="font-rethink text-xs text-white/70 md:hidden">Click to upload</p>
            <p className="font-rethink text-xs text-white/70 hidden md:block">
              Drag & drop or click to upload
            </p>
            <p className="font-rethink text-xs text-white/40">PNG, JPG, GIF, WEBP</p>
          </>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        disabled={disabled}
        onChange={onInputChange}
      />
    </div>
  );
};

const CopyIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden
  >
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

export const PaymentSection: React.FC<{
  paymentChoice: "stripe" | "bank_transfer";
  setPaymentChoice: (choice: "stripe" | "bank_transfer") => void;
  bankProofFile: File | null;
  setBankProofFile: (file: File | null) => void;
  setError: (message: string | null) => void;
  bankDetailsReady: boolean;
  groupRSVPEnabled: boolean;
  attendeeCount: number;
  perPersonPrice: number;
  subtotalAmount: number;
  cardTotalWithFee: number;
  cardFeePortion: number;
  loading: boolean;
}> = ({
  paymentChoice,
  setPaymentChoice,
  bankProofFile,
  setBankProofFile,
  setError,
  bankDetailsReady,
  groupRSVPEnabled,
  attendeeCount,
  perPersonPrice,
  subtotalAmount,
  cardTotalWithFee,
  cardFeePortion,
  loading,
}) => {
  const copyToClipboard = async (_label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      // showSiteToast(`${label} copied`, { variant: "success", autoClose: 2000 });
    } catch {
      // showSiteToast("Could not copy", { variant: "error", autoClose: 2500 });
    }
  };

  return (
    <div className="mt-8 border border-white/20 rounded-lg p-4 sm:p-5 bg-black/20">
      <h3 className="font-rethink text-white text-xs sm:text-sm mb-4 tracking-wide">
        Payment method
      </h3>
      <div className="flex flex-col gap-2 mb-4">
        <label
          htmlFor="payment-method-stripe"
          className={`font-rethink text-xs tracking-wide flex items-center gap-3 rounded-md border-2 px-3 py-2 transition cursor-pointer ${
            paymentChoice === "stripe"
              ? "border-white bg-white/12 text-white"
              : "border-white/40 bg-transparent text-white/85 hover:border-white/70"
          } ${loading ? "pointer-events-none opacity-60" : ""}`}
        >
          <input
            id="payment-method-stripe"
            type="radio"
            name="payment-method-choice"
            className="sr-only"
            checked={paymentChoice === "stripe"}
            onChange={() => {
              setPaymentChoice("stripe");
              setBankProofFile(null);
            }}
            disabled={loading}
          />
          <span
            aria-hidden="true"
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center border-2 rounded-full ${
              paymentChoice === "stripe"
                ? "border-white bg-white text-black"
                : "border-white/60 bg-transparent"
            }`}
          >
            {paymentChoice === "stripe" ? "•" : ""}
          </span>
          <span>Pay with card</span>
        </label>
        {paymentChoice === "stripe" && (
          <div className="ml-4 pl-3 border-l-2 border-white/25 space-y-1 mb-1">
            <p className="font-rethink text-sm text-white/70">
              {groupRSVPEnabled ? (
                <>
                  {attendeeCount} attendee
                  {attendeeCount === 1 ? "" : "s"} × {formatNzd(perPersonPrice)}
                  {" = "}
                  <span className="text-white">{formatNzd(subtotalAmount)}</span>
                </>
              ) : (
                <>
                  Price per person: <span className="text-white">{formatNzd(perPersonPrice)}</span>
                </>
              )}
            </p>
            <p className="font-rethink text-sm text-white/70">
              Total Cost:{" "}
              <span className="text-white font-semibold">{formatNzd(cardTotalWithFee)}</span>
            </p>
            <p className="font-rethink text-sm text-white/45">
              Includes ~{formatNzd(cardFeePortion)} processing fee
            </p>
            <p className="font-rethink text-sm text-amber-200/85 mt-1.5 leading-snug">
              The card processing fee is non-refundable.
            </p>
          </div>
        )}
        <label
          htmlFor="payment-method-bank"
          className={`font-rethink text-xs tracking-wide flex items-center gap-3 rounded-md border-2 px-3 py-2 transition ${
            bankDetailsReady ? "cursor-pointer" : "cursor-not-allowed opacity-60"
          } ${
            paymentChoice === "bank_transfer"
              ? "border-white bg-white/12 text-white"
              : "border-white/40 bg-transparent text-white/85 hover:border-white/70"
          } ${loading ? "pointer-events-none opacity-60" : ""}`}
        >
          <input
            id="payment-method-bank"
            type="radio"
            name="payment-method-choice"
            className="sr-only"
            checked={paymentChoice === "bank_transfer"}
            onChange={() => setPaymentChoice("bank_transfer")}
            disabled={loading || !bankDetailsReady}
          />
          <span
            aria-hidden="true"
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center border-2 rounded-full ${
              paymentChoice === "bank_transfer"
                ? "border-white bg-white text-black"
                : "border-white/60 bg-transparent"
            }`}
          >
            {paymentChoice === "bank_transfer" ? "•" : ""}
          </span>
          <span>Bank transfer</span>
        </label>
        {!bankDetailsReady && (
          <p className="font-rethink text-[10px] text-amber-200/90 ml-1">
            Bank transfer is not enabled for this event.
          </p>
        )}
      </div>

      {bankDetailsReady && paymentChoice === "bank_transfer" && (
        <div className="space-y-4">
          <p className="font-rethink text-sm text-white/75">
            Transfer <span className="text-white font-semibold">{formatNzd(subtotalAmount)}</span>{" "}
            total (
            {groupRSVPEnabled ? (
              <>
                {attendeeCount} × {formatNzd(perPersonPrice)}
              </>
            ) : (
              <>1 × {formatNzd(perPersonPrice)}</>
            )}
            ), then upload a screenshot of your confirmation.
          </p>
          <p className="font-rethink text-sm text-amber-200/85">
            Put your <span className="text-amber-200 font-bold">name</span> or{" "}
            <span className="text-amber-200 font-bold">UPI</span> in the transfer reference so we
            can match your payment.
          </p>
          <div>
            <p className="font-rethink text-xs text-white/60 mb-2">Account name</p>
            <div className="relative pixel-input flex min-h-[44px] items-center py-2 pl-3 pr-11">
              <span className="font-rethink text-sm text-white min-w-0 flex-1 break-all text-left">
                {SITE_BANK_ACCOUNT_NAME}
              </span>
              <button
                type="button"
                className="absolute right-1 top-1/2 flex h-9 w-9 shrink-0 -translate-y-1/2 items-center justify-center border-0 bg-transparent p-0 text-white/85 transition-colors hover:text-white disabled:opacity-50"
                onClick={() => copyToClipboard("Account name", SITE_BANK_ACCOUNT_NAME)}
                disabled={loading}
                aria-label="Copy account name"
              >
                <CopyIcon />
              </button>
            </div>
          </div>
          <div>
            <p className="font-rethink text-xs text-white/60 mb-2">Account number</p>
            <div className="relative pixel-input flex min-h-[44px] items-center py-2 pl-3 pr-11">
              <span className="font-rethink text-sm text-white min-w-0 flex-1 break-all text-left tracking-wide">
                {SITE_BANK_ACCOUNT_NUMBER}
              </span>
              <button
                type="button"
                className="absolute right-1 top-1/2 flex h-9 w-9 shrink-0 -translate-y-1/2 items-center justify-center border-0 bg-transparent p-0 text-white/85 transition-colors hover:text-white disabled:opacity-50"
                onClick={() => copyToClipboard("Account number", SITE_BANK_ACCOUNT_NUMBER)}
                disabled={loading}
                aria-label="Copy account number"
              >
                <CopyIcon />
              </button>
            </div>
          </div>
          <div>
            <label className="font-rethink block mb-2 text-xs text-white/80">
              Payment confirmation screenshot
              <span className="text-red-400">*</span>
            </label>
            <PaymentProofDropZone
              disabled={loading}
              file={bankProofFile}
              onFile={setBankProofFile}
              onValidationError={(msg) => {
                setError(msg);
                showSiteToast(msg, {
                  variant: "error",
                  autoClose: 3000,
                });
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
