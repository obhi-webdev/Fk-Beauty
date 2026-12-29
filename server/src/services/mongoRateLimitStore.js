import mongoose from "mongoose";
import { createHash } from "node:crypto";

const COLLECTION = "api_rate_limits";

let indexPromise = null;

export async function initializeRateLimitStore() {

  if (!mongoose.connection.db) {
    throw new Error("Database unavailable");
  }

  const collection =
    mongoose.connection.db.collection(COLLECTION);

  if (!indexPromise) {

    indexPromise = collection.createIndex(
      { resetAt: 1 },
      {
        expireAfterSeconds: 0,
        name: "rate_limit_expiration",
      }
    ).catch(error => {

      indexPromise = null;

      throw error;

    });

  }

  await indexPromise;

  return collection;

}

export class MongoRateLimitStore {

  localKeys = false;

  constructor(namespace) {

    this.prefix = namespace;

    this.windowMs = 60000;

  }

  init(options) {

    this.windowMs = options.windowMs;

  }

  getKey(key) {

    return createHash("sha256")
      .update(`${this.prefix}:${key}`)
      .digest("hex");

  }

  async increment(key) {

    const collection =
      await initializeRateLimitStore();

    const now = new Date();

    const resetAt = new Date(
      now.getTime() + this.windowMs
    );

    const id = this.getKey(key);

    const expired = {
      $lte: [
        {
          $ifNull: [
            "$resetAt",
            new Date(0),
          ],
        },
        now,
      ],
    };

    const pipeline = [
      {
        $set: {

          totalHits: {
            $cond: [
              expired,
              1,
              {
                $add: [
                  { $ifNull: ["$totalHits", 0] },
                  1,
                ],
              },
            ],
          },

          resetAt: {
            $cond: [
              expired,
              resetAt,
              "$resetAt",
            ],
          },

        },
      },
    ];

    let result;

    try {

      result = await collection.findOneAndUpdate(
        { _id: id },
        pipeline,
        {
          upsert: true,
          returnDocument: "after",
        }
      );

    } catch (error) {

      if (error.code !== 11000) {
        throw error;
      }

      result = await collection.findOneAndUpdate(
        { _id: id },
        pipeline,
        {
          returnDocument: "after",
        }
      );

    }

    if (!result) {
      throw new Error("Rate limit update failed");
    }

    return {
      totalHits: result.totalHits,
      resetTime: result.resetAt,
    };

  }

  async decrement(key) {

    const collection =
      await initializeRateLimitStore();

    await collection.updateOne(
      {
        _id: this.getKey(key),
        totalHits: { $gt: 0 },
        resetAt: { $gt: new Date() },
      },
      {
        $inc: { totalHits: -1 },
      }
    );

  }

  async resetKey(key) {

    const collection =
      await initializeRateLimitStore();

    await collection.deleteOne({
      _id: this.getKey(key),
    });

  }

}
