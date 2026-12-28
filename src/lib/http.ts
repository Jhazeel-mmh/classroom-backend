import type { Response } from "express";
import { z } from "zod";

export const MAX_LIMIT = 100;

export const listQuery = z.object({
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().positive().max(100000).default(1),
    limit: z.coerce.number().int().positive().max(MAX_LIMIT).default(10),
});

export const idParam = z.coerce.number().int().positive().max(2147483647);

/** Escapes the LIKE wildcards so a search for "%" looks for that character. */
export const likePattern = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;

export const paginated = (data: unknown[], page: number, limit: number, total: number) => ({
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
});

export const badRequest = (res: Response, error: z.ZodError) => {
    const first = error.issues[0];
    res.status(400).json({ error: first ? `${first.path.join(".") || "request"}: ${first.message}` : "Invalid request" });
};

/** Postgres "unique_violation", wherever the driver puts the code. */
export const isUniqueViolation = (error: unknown): boolean => {
    const code = (e: unknown) => (e as { code?: string } | undefined)?.code;
    return code(error) === "23505" || code((error as { cause?: unknown })?.cause) === "23505";
};
