#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }
    args[key] = value;
    i += 1;
  }
  return args;
}

function requireArg(args, key) {
  const val = args[key];
  if (!val) {
    throw new Error(`Missing required argument --${key}`);
  }
  return val;
}

function renderCask({ version, assetVersion, tag, repo, macosArm64Sha256, macosAmd64Sha256 }) {
  const releaseTag = tag === `v${version}` ? "v#{version}" : tag;
  const fileVersion = assetVersion === version ? "#{version}" : assetVersion;
  return `cask "local-dev-services" do
  arch arm: "arm64", intel: "amd64"

  version "${version}"
  sha256 arm:   "${macosArm64Sha256}",
         intel: "${macosAmd64Sha256}"

  url "https://github.com/${repo}/releases/download/${releaseTag}/Local-Dev-Services_${fileVersion}_macos_#{arch}.dmg"
  name "Local Dev Services"
  desc "Cross-platform local development service manager without Docker or root privileges"
  homepage "https://github.com/${repo}"

  livecheck do
    url :url
    strategy :github_latest
  end

  app "Local Dev Services.app"

  zap trash: [
    "~/Library/Application Support/dev.localdevservices.app",
    "~/Library/Caches/dev.localdevservices.app",
    "~/Library/Preferences/dev.localdevservices.app.plist",
    "~/Library/Saved Application State/dev.localdevservices.app.savedState",
  ]
end
`;
}

function renderFormula({ version, assetVersion, tag, repo, linuxAmd64Sha256, linuxArm64Sha256 }) {
  const releaseTag = tag === `v${version}` ? "v#{version}" : tag;
  const fileVersion = assetVersion === version ? "#{version}" : assetVersion;
  return `class LocalDevServices < Formula
  desc "Cross-platform local development service manager without Docker or root privileges"
  homepage "https://github.com/${repo}"
  version "${version}"

  depends_on :linux

  on_linux do
    on_intel do
      url "https://github.com/${repo}/releases/download/${releaseTag}/Local-Dev-Services_${fileVersion}_linux_amd64.AppImage"
      sha256 "${linuxAmd64Sha256}"
    end

    on_arm do
      url "https://github.com/${repo}/releases/download/${releaseTag}/Local-Dev-Services_${fileVersion}_linux_arm64.AppImage"
      sha256 "${linuxArm64Sha256}"
    end
  end

  def install
    appimage = Dir["Local-Dev-Services_*.AppImage"].first
    chmod 0755, appimage
    libexec.install appimage => "local-dev-services.AppImage"
    (bin/"local-dev-services").write <<~EOS
      #!/bin/bash
      exec "#{libexec}/local-dev-services.AppImage" "$@"
    EOS
  end

  def caveats
    <<~EOS
      On macOS, install the desktop app via Cask instead:
        brew install --cask lamminhthien-org/tap/local-dev-services
    EOS
  end

  test do
    assert_predicate libexec/"local-dev-services.AppImage", :exist?
    assert_predicate bin/"local-dev-services", :executable?
  end
end
`;
}

function main() {
  const args = parseArgs(process.argv);
  const version = requireArg(args, "version").replace(/^v/, "");
  const assetVersion = (args["asset-version"] || version).replace(/^v/, "");
  const tag = args.tag || `v${version}`;
  const repo = args.repo || "lamminhthien-org/local-dev-services";
  const outDir = requireArg(args, "out-dir");

  const macosArm64Sha256 = requireArg(args, "macos-arm64-sha256");
  const macosAmd64Sha256 = requireArg(args, "macos-amd64-sha256");
  const linuxAmd64Sha256 = requireArg(args, "linux-amd64-sha256");
  const linuxArm64Sha256 = requireArg(args, "linux-arm64-sha256");

  const casksDir = path.join(outDir, "Casks");
  const formulaDir = path.join(outDir, "Formula");
  fs.mkdirSync(casksDir, { recursive: true });
  fs.mkdirSync(formulaDir, { recursive: true });

  const caskPath = path.join(casksDir, "local-dev-services.rb");
  const formulaPath = path.join(formulaDir, "local-dev-services.rb");

  fs.writeFileSync(
    caskPath,
    renderCask({ version, assetVersion, tag, repo, macosArm64Sha256, macosAmd64Sha256 }),
    "utf8",
  );
  fs.writeFileSync(
    formulaPath,
    renderFormula({ version, assetVersion, tag, repo, linuxAmd64Sha256, linuxArm64Sha256 }),
    "utf8",
  );

  console.log(`Generated ${caskPath}`);
  console.log(`Generated ${formulaPath}`);
}

main();
