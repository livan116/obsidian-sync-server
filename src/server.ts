import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "50mb" }));

const PORT = parseInt(process.env.PORT || "3000", 10);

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

  console.log("\n═══════════════════════════════════════");
  console.log("📤 UPLOAD REQUEST");
  console.log("═══════════════════════════════════════");
  console.log("Vault ID:", vaultId);
  console.log("Filename:", filename);
  console.log("Hash:", hash);
  console.log("Content length:", content?.length || 0);
  console.log("Timestamp:", timestamp);

  if (!vaultData[vaultId]) {
    vaultData[vaultId] = {};
    console.log("✨ Created new vault storage:", vaultId);
  }

  const oldHash = vaultData[vaultId][filename]?.hash;
  
  vaultData[vaultId][filename] = {
    hash,
    content,
    timestamp: timestamp || Date.now(),
  };

  if (oldHash && oldHash !== hash) {
    console.log("✅ File UPDATED (hash changed)");
    console.log("   Old hash:", oldHash);
    console.log("   New hash:", hash);
  } else if (oldHash) {
    console.log("⚪ File uploaded (no change)");
  } else {
    console.log("✅ New file CREATED");
  }

  console.log("📊 Server now has", Object.keys(vaultData[vaultId]).length, "files for this vault");
  console.log("═══════════════════════════════════════\n");

  res.json({ success: true });
});

app.post("/sync/pull", (req, res) => {
  const { vaultId, files } = req.body;

  console.log("\n═══════════════════════════════════════");
  console.log("📥 PULL REQUEST");
  console.log("═══════════════════════════════════════");
  console.log("Vault ID:", vaultId);
  console.log("Client sent", files?.length || 0, "files");

  const updates: any[] = [];

  if (!vaultData[vaultId]) {
    console.log("⚠️  WARNING: No data on server for vault:", vaultId);
    console.log("Available vaults:", Object.keys(vaultData));
    console.log("═══════════════════════════════════════\n");
    return res.json({ updates });
  }

  const serverFiles = vaultData[vaultId];
  console.log("Server has", Object.keys(serverFiles).length, "files for this vault");
  console.log("\n--- File Comparison ---");

  // Show what's on the server
  console.log("\n📁 Files on SERVER:");
  for (const filename in serverFiles) {
    console.log(`   ${filename} (hash: ${serverFiles[filename].hash.substring(0, 10)}...)`);
  }

  // Show what client sent
  console.log("\n💻 Files from CLIENT:");
  files.forEach((f: any) => {
    console.log(`   ${f.filename} (hash: ${f.hash?.substring(0, 10)}...)`);
  });

  console.log("\n--- Checking for Updates ---");

  // Check each file on the server
  for (const filename in serverFiles) {
    const serverFile = serverFiles[filename];
    const localFile = files.find((f: any) => f.filename === filename);

    console.log(`\n🔍 Checking: ${filename}`);

    if (!localFile) {
      console.log("   ➡️  NOT on client - will SEND");
      updates.push({
        filename: filename,
        content: serverFile.content,
      });
    } else {
      console.log("   Client hash:", localFile.hash?.substring(0, 10) + "...");
      console.log("   Server hash:", serverFile.hash?.substring(0, 10) + "...");
      
      if (localFile.hash !== serverFile.hash) {
        console.log("   ➡️  DIFFERENT - will SEND update");
        updates.push({
          filename: filename,
          content: serverFile.content,
        });
      } else {
        console.log("   ✅ SAME - skip");
      }
    }
  }

  console.log("\n📊 RESULT: Sending", updates.length, "updates to client");
  updates.forEach(u => {
    console.log(`   - ${u.filename}`);
  });
  
  console.log("═══════════════════════════════════════\n");

  res.json({ updates });
});

// Debug endpoint
app.get("/debug/:vaultId", (req, res) => {
  const { vaultId } = req.params;
  
  console.log("\n🔍 DEBUG REQUEST for vault:", vaultId);
  
  const files = vaultData[vaultId] || {};
  
  const fileList = Object.keys(files).map(filename => ({
    filename,
    hash: files[filename].hash,
    timestamp: new Date(files[filename].timestamp).toISOString(),
    contentLength: files[filename].content.length,
    contentPreview: files[filename].content.substring(0, 100)
  }));

  console.log("Files in vault:", fileList.length);
  fileList.forEach(f => {
    console.log(`  - ${f.filename} (${f.hash.substring(0, 10)}...)`);
  });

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
  console.log(`Debug endpoint: http://localhost:${PORT}/debug/{vaultId}`);
  console.log("═══════════════════════════════════════\n");
});