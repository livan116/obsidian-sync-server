import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "50mb" }));

const PORT = 3000;

// In-memory storage with timestamps
interface FileData {
  hash: string;
  content: string;
  timestamp: number;
}

interface VaultData {
  [vaultId: string]: {
    [filename: string]: FileData;
  };
}

let vaultData: VaultData = {};

app.get("/", (req, res) => {
  res.send("Obsidian Sync Server Running");
});

app.post("/sync/upload", (req, res) => {
  const { vaultId, filename, hash, content, timestamp } = req.body;

  console.log("\n📤 UPLOAD:", filename, "from vault:", vaultId?.substring(0, 12));

  if (!vaultData[vaultId]) {
    vaultData[vaultId] = {};
    console.log("✨ Created new vault storage");
  }

  const oldHash = vaultData[vaultId][filename]?.hash;
  
  vaultData[vaultId][filename] = {
    hash,
    content,
    timestamp: timestamp || Date.now(),
  };

  if (oldHash && oldHash !== hash) {
    console.log("✅ File UPDATED (hash changed)");
  } else if (oldHash) {
    console.log("⚪ File uploaded (no change)");
  } else {
    console.log("✅ New file CREATED");
  }

  console.log("📊 Vault now has", Object.keys(vaultData[vaultId]).length, "files");

  res.json({ success: true });
});

app.post("/sync/pull", (req, res) => {
  const { vaultId, files } = req.body;

  console.log("\n📥 PULL from vault:", vaultId?.substring(0, 12));
  console.log("   Client has", files?.length || 0, "files");

  const updates: any[] = [];

  if (!vaultData[vaultId]) {
    console.log("⚠️  No data for this vault");
    return res.json({ updates });
  }

  const serverFiles = vaultData[vaultId];
  console.log("   Server has", Object.keys(serverFiles).length, "files");

  // Check each file on the server
  for (const filename in serverFiles) {
    const serverFile = serverFiles[filename];
    const localFile = files.find((f: any) => f.filename === filename);

    if (!localFile) {
      // File not on client
      updates.push({
        filename: filename,
        content: serverFile.content,
      });
      console.log("   ➡️  SEND:", filename, "(not on client)");
    } else if (localFile.hash !== serverFile.hash) {
      // Hash mismatch
      updates.push({
        filename: filename,
        content: serverFile.content,
      });
      console.log("   ➡️  SEND:", filename, "(hash differs)");
    }
  }

  console.log("📊 Sending", updates.length, "updates");

  res.json({ updates });
});

// Debug endpoint to view vault contents
app.get("/debug/:vaultId", (req, res) => {
  const { vaultId } = req.params;
  const files = vaultData[vaultId] || {};
  
  const fileList = Object.keys(files).map(filename => ({
    filename,
    hash: files[filename].hash,
    timestamp: new Date(files[filename].timestamp).toISOString(),
    contentLength: files[filename].content.length,
    contentPreview: files[filename].content.substring(0, 100)
  }));

  res.json({ 
    vaultId, 
    fileCount: fileList.length,
    files: fileList,
    allVaultIds: Object.keys(vaultData)
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("═══════════════════════════════════════");
  console.log("🚀 Obsidian Sync Server");
  console.log("═══════════════════════════════════════");
  console.log(`Running on: http://localhost:${PORT}`);
  console.log(`Debug: http://localhost:${PORT}/debug/{vaultId}`);
  console.log("═══════════════════════════════════════\n");
});