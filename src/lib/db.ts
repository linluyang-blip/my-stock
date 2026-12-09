import dns from "node:dns";
import mongoose from "mongoose";

// 開發模式下程式碼熱更新會重新執行這個檔案，把連線存在 globalThis 避免一直開新連線
const g = globalThis as typeof globalThis & { _mongoose?: Promise<typeof mongoose> };

/**
 * mongodb+srv:// 連線字串要先查 DNS 的 SRV 紀錄。有些電腦（VPN、本機 DNS 代理）
 * 讓 Node 的 DNS 指向 127.0.0.1 而查不到，出現 querySrv ECONNREFUSED；
 * 這時改用公用 DNS 再連一次。
 */
async function connectWithSrvFallback(uri: string) {
  const opts = { serverSelectionTimeoutMS: 8000 };
  try {
    return await mongoose.connect(uri, opts);
  } catch (err) {
    const e = err as { syscall?: string; code?: string };
    if (e.syscall !== "querySrv" || !["ECONNREFUSED", "ETIMEOUT"].includes(e.code ?? "")) throw err;
    console.warn(`[db] SRV 查詢失敗（DNS ${dns.getServers().join(", ")}），改用公用 DNS 重試`);
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
    return await mongoose.connect(uri, opts);
  }
}

export function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("沒有設定 MONGODB_URI 環境變數");
  if (!g._mongoose) {
    g._mongoose = connectWithSrvFallback(uri).catch((err) => {
      g._mongoose = undefined; // 連線失敗下次再重試
      throw err;
    });
  }
  return g._mongoose;
}
