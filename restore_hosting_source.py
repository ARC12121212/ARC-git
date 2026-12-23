#!/usr/bin/env python3
"""Reconstruct ARC v298 source + private hosting content from the checked-in ZIP parts."""
import argparse
import hashlib
import pathlib
import shutil
import tempfile
import zipfile

BASE = pathlib.Path(__file__).resolve().parent
PARTS = [
  [
    "ARC-Hosting-Content-v298.zip.part-00",
    "083eb222d84330866ab5d0ea610dbd7bc6fe29c093bd1b94a4f01ca9263e8b93",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-01",
    "2561850ea10d9421de700eab5d4a04cf8bd8da7311d33e9a7e8dc4644a906842",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-02",
    "51926a4c83d4222015cbed32af2c3f2adb82a5d52fce7838d9b1347cfe0afeef",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-03",
    "2982156daab24319e95a8e280acc99ab338d2595a97e7819767081bad2847dd9",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-04",
    "ff58880ed892e8f86942336eaaf1b3ed8633863c635626f50837db9b234c254d",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-05",
    "f3b425f529665a3b20e4308c3e292015002a741b00d8c2cdd77662409e7a7abf",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-06",
    "933737b68127eadf370daaf45be99c457dee75a4de8b719b2a64e67b26435c2c",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-07",
    "cd6c392dc1ffe9c7137b501ce52572c7e681f837a57e14cbbe4b9d2084914616",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-08",
    "db2fb2ac5ad413da184536758cb88f42720efd3b955483a764ea9039b026dca3",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-09",
    "fccf4b183b8c21147cf52d350b98bdafc9d9c7d14f70842c32490734562560a8",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-10",
    "ed0fd2c86e6cf787720251f2d5e0c75907e6cda814f9a5b0bcac3f9bf1d7651e",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-11",
    "e7909a9b599b373e64dec6ea770697bbb93b7cedf87dcb465f255bad3499fd4e",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-12",
    "bf5190266046f92126dfe3a740825a710c0236ddbaf928e7bca00baf782276df",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-13",
    "66fc58927299bfd153a2ca1aee6b4c54ef5f63ab2b19716bf092e7249253a23d",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-14",
    "53163962569c8e04f3c9ff79bc0ca0a8c62ccc7b99b6bbce14a8e41084ca530d",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-15",
    "087eee6bd57e35c6040b804e6926c89e45cb7d36f6951e6ed314dfcddcd4d428",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-16",
    "9a803e9117bb9d55f2adc7001428f51627cedf94fccc67a715ed374997811208",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-17",
    "6b11c4efecfc7e752d4eedafe801490bca0e83ee83023c458a977e552b966d8c",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-18",
    "b807bb04f565a47ef87937b5655d7081153707f87452ca96d0f48cc6fe8f112b",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-19",
    "0f96f74bff95b411057e22e018a7cd22098452dc20dc066bbbaf1149291dfb66",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-20",
    "ad868a115433d475da2427c311591c6f831f40e9378abc7277ebe8e44455fb39",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-21",
    "6d8b6e6afc568f61a90a96c1315769abd60afcd8d04283f124c2c2dcece55a4b",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-22",
    "685b781a91c7e8987ef43613fd60caa201e2b5f9921b86881f41c89d906d411e",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-23",
    "db5b4ffd04f422e04c855fc1216d74e049589597218afccb04daa19fa9ace93f",
    5800000
  ],
  [
    "ARC-Hosting-Content-v298.zip.part-24",
    "5750100d841287d47d63e768acdabdd474def23930ddc39940f75f4b7d47b493",
    5115435
  ]
]
SOURCE_SHA = "b255a7b8e738d7f39b102d516372e78cc45a8a4c512da0a7ee3a7850e2773dad"
CONTENT_SHA = "4b8851b7d208a3a5b2ca6e55a3bd5c59abec741cbfb054e3c31287f87d1ac003"
SUPPLEMENT_SHA = "b6605289ab50daf8d16d4040c7b9c9d21bbef24b24bb03cc0e22bd8a1afe85d8"

def check(file, digest, size=None):
    if not file.is_file() or (size is not None and file.stat().st_size != size):
        raise SystemExit(f"Missing or wrong size: {file}")
    with file.open("rb") as src:
        if hashlib.file_digest(src, "sha256").hexdigest() != digest:
            raise SystemExit(f"SHA256 mismatch: {file}")
    return file

def extract(file, target):
    with zipfile.ZipFile(file) as z:
        for name in z.namelist():
            path = pathlib.PurePosixPath(name)
            if path.is_absolute() or ".." in path.parts:
                raise SystemExit(f"Unsafe archive path: {name}")
        z.extractall(target)

def main():
    ap = argparse.ArgumentParser(__doc__)
    ap.add_argument("--output", default="arc-hosting-source")
    args = ap.parse_args()
    dest = pathlib.Path(args.output).resolve()
    if dest.exists():
        raise SystemExit("Choose an unused output path; existing files will not be overwritten.")
    source = check(BASE / "ARC-Clean-Source-v298.zip", SOURCE_SHA)
    supplement = check(BASE / "hosting-content" / "ARC-Hosting-Supplement-v298.zip", SUPPLEMENT_SHA)
    with tempfile.TemporaryDirectory() as td:
        combined = pathlib.Path(td) / "ARC-Hosting-Content-v298.zip"
        with combined.open("wb") as out:
            for name, sha, size in PARTS:
                path = check(BASE / "hosting-content" / name, sha, size)
                with path.open("rb") as chunk:
                    shutil.copyfileobj(chunk, out)
        check(combined, CONTENT_SHA, 144315435)
        dest.mkdir(parents=True)
        extract(source, dest)
        extract(combined, dest)
        extract(supplement, dest)
    print(f"Restored {dest}. Configure the authorized hosting environment and run the normal build in staging.")

if __name__ == "__main__":
    main()
