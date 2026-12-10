import mongoose, { type Connection, type Model } from "mongoose";
import { getCloudflareContext } from "@opennextjs/cloudflare";

const MONGO_URI = process.env.MONGO_URI ?? process.env.MONGODB_URI;

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
}

const cached = globalThis.mongooseCache ?? { conn: null, promise: null };
if (process.env.NODE_ENV !== "production") globalThis.mongooseCache = cached;

/**
 * Cloudflare Workers can't reuse a socket opened while serving one request from
 * another request (the second request hangs and is cancelled). So on Workers a
 * connection is opened per request, keyed by the request's ExecutionContext,
 * and models are bound to it. Elsewhere (Vercel, `next dev`) the usual
 * process-wide cached default connection is used.
 */
const IS_WORKERS =
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
const requestConnections = new WeakMap<object, Promise<Connection>>();

function requestConnection(uri: string): Promise<Connection> {
  const { ctx } = getCloudflareContext();
  let pending = requestConnections.get(ctx);
  if (!pending) {
    pending = mongoose
      // Indexes are managed by the long-lived deployment; don't re-sync them on
      // every per-request connection.
      .createConnection(uri, { autoIndex: false, autoCreate: false, maxPoolSize: 1 })
      .asPromise();
    pending.catch(() => requestConnections.delete(ctx));
    requestConnections.set(ctx, pending);
  }
  return pending;
}

export async function connectDB(): Promise<typeof mongoose> {
  if (!MONGO_URI) throw new Error("Missing MONGO_URI or MONGODB_URI in .env");
  if (cached.conn) return cached.conn;
  if (cached.promise) return cached.promise;
  cached.promise = mongoose.connect(MONGO_URI);
  cached.conn = await cached.promise;
  return cached.conn;
}

/**
 * Connects and returns `model` bound to the right connection: the model itself
 * on the default connection, or its per-request copy on Workers.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any model type
export async function dbModel<M extends Model<any>>(model: M): Promise<M> {
  if (!IS_WORKERS) {
    await connectDB();
    return model;
  }
  if (!MONGO_URI) throw new Error("Missing MONGO_URI or MONGODB_URI in .env");
  const conn = await requestConnection(MONGO_URI);
  return (conn.models[model.modelName] ?? conn.model(model.modelName, model.schema)) as M;
}
