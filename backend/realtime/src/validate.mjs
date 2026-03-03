import { ZodError } from "zod";
import { apiError, ErrorCodes } from "./errors.mjs";

export function parseWith(schema, data) {
  try {
    return schema.parse(data);
  } catch (e) {
    if (e instanceof ZodError) {
      throw apiError(ErrorCodes.VALIDATION_ERROR, "Invalid request", {
        issues: e.issues,
      });
    }
    throw e;
  }
}
