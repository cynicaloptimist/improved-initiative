import { ErrorRequestHandler } from "express";

export const handleRequestBodyError: ErrorRequestHandler = (
  error,
  req,
  res,
  next
) => {
  if (error?.type !== "entity.too.large") {
    return next(error);
  }

  console.warn("Request body too large:", {
    method: req.method,
    path: req.path,
    contentType: req.get("content-type"),
    limitBytes: error.limit,
    lengthBytes: error.length,
    receivedBytes: error.received
  });

  res.status(413).send("Request body too large. Please send less data.");
};
