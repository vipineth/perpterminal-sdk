import * as v from "valibot";
import type { WithRaw } from "./types";

/**
 * Creates a pipeline that validates raw data, normalizes it,
 * and attaches the raw data to the '_raw' property.
 */
export function createUnifiedSchema<
  TRaw extends v.GenericSchema<any, any, any>,
  TNormalized extends object,
>(rawSchema: TRaw, normalizer: (input: v.InferOutput<TRaw>) => TNormalized) {
  return v.pipe(
    rawSchema,
    v.transform((input) => {
      const normalized = normalizer(input);
      // Non-enumerable _raw to prevent cluttering console logs but allow programmatic access
      Object.defineProperty(normalized, "_raw", {
        value: input,
        enumerable: false,
        writable: false,
        configurable: false,
      });
      return normalized as WithRaw<TNormalized, v.InferOutput<TRaw>>;
    }),
  );
}
