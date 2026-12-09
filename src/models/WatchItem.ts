import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

// 追蹤清單的一檔股票；sortOrder 決定在儀表板上的順序（新加的排最後）
const watchItemSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, match: /^\w{4,6}$/ },
    name: { type: String, required: true },
    sortOrder: { type: Number, required: true },
  },
  { timestamps: true },
);

export type WatchItemDoc = InferSchemaType<typeof watchItemSchema>;

// 熱更新時 model 已經註冊過就直接拿來用，避免 OverwriteModelError
export const WatchItem: Model<WatchItemDoc> =
  (mongoose.models.WatchItem as Model<WatchItemDoc>) ?? mongoose.model("WatchItem", watchItemSchema);
