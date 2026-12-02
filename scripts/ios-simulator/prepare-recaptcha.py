"""Prepare the native reCAPTCHA pods in the disposable 3.7.7 (195) simulator checkout."""

import argparse
import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path
from tempfile import NamedTemporaryFile


SOURCE_COMMIT = "b73f94c397d22c75a7c6267b15b456c587b33880"
SOURCE_SHA256 = "7131ddf3fac6589d2a567c9da02de3e2d13b05c4b517cc98ff3354a112481a81"


def download(url, path, digest):
    if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        subprocess.run(["curl", "-fLsS", "--retry", "2", "-o", path, url], check=True)
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise SystemExit(f"SHA-256 mismatch for {path.name}")


def replace_once(path, original, replacement):
    text = path.read_text()
    if text.count(replacement) == 1:
        return
    if text.count(original) != 1:
        raise SystemExit(f"Unexpected contents in {path}")
    # Replace the directory entry so a hard-linked package in the pnpm store stays intact.
    with NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as output:
        output.write(text.replace(original, replacement))
    new_file = Path(output.name)
    shutil.copymode(path, new_file)
    new_file.replace(path)


def locked_versions(text):
    pods = text.partition("\nDEPENDENCIES:")[0]
    return dict(re.findall(r"^  - ([^ :(]+) \(([^)]+)\):?$", pods, re.MULTILINE))


def prepare(root, source_commit):
    ios = root / "packages/mobile/ios"
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    if commit != source_commit:
        raise SystemExit(f"Expected disposable frontend checkout {source_commit}, found {commit}.")
    bridge = root / "node_modules/@google-cloud/recaptcha-enterprise-react-native"
    if json.loads((bridge / "package.json").read_text())["version"] != "18.9.2":
        raise SystemExit("Expected the 18.9.2 React Native bridge.")
    spec = Path(__file__).with_name("RecaptchaEnterpriseSDK.podspec.json")
    binary_spec = json.loads(spec.read_text())
    version = binary_spec["version"]
    sources = f"recaptcha-enterprise-mobile-sdk-{version}"
    vendor = ios / ".appium-recaptcha"
    frameworks = vendor / "binary/Frameworks"
    frameworks.mkdir(parents=True, exist_ok=True)
    download(
        f"https://codeload.github.com/GoogleCloudPlatform/recaptcha-enterprise-mobile-sdk/tar.gz/refs/tags/{version}",
        vendor / "sources.tar.gz", SOURCE_SHA256,
    )
    download(binary_spec["source"]["http"], vendor / "sdk.zip", binary_spec["source"]["sha256"])
    subprocess.run(["tar", "-xzf", vendor / "sources.tar.gz", "-C", vendor], check=True)
    subprocess.run(["ditto", "-x", "-k", vendor / "sdk.zip", frameworks], check=True)
    shutil.copyfile(spec, vendor / "binary" / spec.name)

    anchor = "  pod 'SquarePointOfSaleSDK'"
    replace_once(
        ios / "Podfile", anchor,
        f"  pod 'RecaptchaEnterprise', :path => '.appium-recaptcha/{sources}'\n"
        f"  pod 'RecaptchaEnterpriseSDK', :path => '.appium-recaptcha/binary'\n{anchor}",
    )
    replace_once(
        bridge / "recaptcha-enterprise-react-native.podspec",
        "s.dependency 'RecaptchaEnterprise', '>=18.9.1', '<=18.9.2'",
        f"s.dependency 'RecaptchaEnterprise', '={version}'",
    )
    subprocess.run([
        "bundle", "exec", "pod", "update", "RecaptchaEnterprise", "RecaptchaEnterpriseSDK",
        "recaptcha-enterprise-react-native", "--no-repo-update",
    ], cwd=ios, check=True)
    stock = subprocess.check_output(["git", "show", "HEAD:packages/mobile/ios/Podfile.lock"], cwd=root, text=True)
    expected = locked_versions(stock)
    expected.update(RecaptchaEnterprise=version, RecaptchaEnterpriseSDK=version)
    actual = locked_versions((ios / "Podfile.lock").read_text())
    if actual != expected:
        differences = sorted(k for k in expected.keys() | actual.keys() if actual.get(k) != expected.get(k))
        raise SystemExit(f"Unexpected resolved pod versions: {', '.join(differences)}")
    print(f"Verified Google reCAPTCHA {version} and all {len(expected) - 2} other locked pod versions.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("frontend", type=Path)
    parser.add_argument("--source-commit", default=SOURCE_COMMIT)
    args = parser.parse_args()
    prepare(args.frontend.resolve(), args.source_commit)
