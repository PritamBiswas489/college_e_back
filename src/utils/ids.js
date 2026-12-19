const maxId = 9223372036854775807n;
class InvalidIdError extends Error {}

export function normalizeId(value) {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) return null;
    value = String(value);
  }
  if (typeof value !== "string" || !/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > maxId) return null;
  return value;
}

export function normalizeBodyIds(req, res, next) {
  function visit(value) {
    if (Array.isArray(value)) return value.map(visit);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => {
      if ((key === "id" || key.endsWith("_id")) && item !== null && item !== undefined) {
        const id = normalizeId(item);
        if (!id) throw new InvalidIdError(`Invalid ${key}: provide a positive BIGINT ID as a decimal string`);
        return [key, id];
      }

      if (key.endsWith("_ids") && Array.isArray(item)) {
        return [key, item.map((value) => {
          const id = normalizeId(value);
          if (!id) throw new InvalidIdError(`Invalid ${key}: provide positive BIGINT IDs as decimal strings`);
          return id;
        })];
      }
      return [key, visit(item)];
    }));
  }
  try {
    if (req.body) req.body = visit(req.body);
    for (const [key, value] of Object.entries(req.query || {})) {
      if ((key === "id" || key.endsWith("_id")) && !normalizeId(value)) {
        throw new InvalidIdError(`Invalid ${key}: provide a positive BIGINT ID as a decimal string`);
      }
    }
    next();
  } catch (error) {
    if (error instanceof InvalidIdError) return res.status(400).json({ success: false, message: error.message });
    next(error);
  }
}

export function validateIdParam(req, res, next, value) {
  if (!normalizeId(value)) {
    return res.status(400).json({ success: false, message: "Invalid ID: provide a positive BIGINT ID as a decimal string" });
  }
  next();
}
