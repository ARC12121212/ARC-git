#!/usr/bin/env python3
# AES-256-GCM, authenticated 8-byte magic + 12-byte nonce; 16-byte tag at end.
import argparse, pathlib, os, hashlib
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
MAGIC=b'ARCENC1\n'; CHUNK=1024*1024
p=argparse.ArgumentParser(); p.add_argument('mode',choices=['encrypt','decrypt','verify']); p.add_argument('input'); p.add_argument('key_file'); p.add_argument('output',nargs='?'); a=p.parse_args()
key=bytes.fromhex(pathlib.Path(a.key_file).read_text().strip()); assert len(key)==32,'Expected 32-byte hex key'
src=pathlib.Path(a.input); digest=hashlib.sha256()
if a.mode=='encrypt':
 assert a.output; nonce=os.urandom(12); h=MAGIC+nonce; ctx=Cipher(algorithms.AES(key),modes.GCM(nonce)).encryptor();ctx.authenticate_additional_data(h)
 with src.open('rb') as f,open(a.output,'xb') as o:
  o.write(h)
  while chunk:=f.read(CHUNK): digest.update(chunk);o.write(ctx.update(chunk))
  o.write(ctx.finalize());o.write(ctx.tag)
else:
 with src.open('rb') as f:
  h=f.read(20);assert h[:8]==MAGIC,'Wrong archive format';f.seek(-16,2);tag=f.read(16);f.seek(20);remain=src.stat().st_size-36;assert remain>=0
  ctx=Cipher(algorithms.AES(key),modes.GCM(h[8:],tag)).decryptor();ctx.authenticate_additional_data(h)
  o=None;tmp=None
  try:
   if a.mode=='decrypt':
    assert a.output; tmp=pathlib.Path(a.output+'.partial'); o=tmp.open('xb')
   while remain:
    chunk=f.read(min(CHUNK,remain));assert chunk;remain-=len(chunk);plain=ctx.update(chunk);digest.update(plain)
    if o:o.write(plain)
   ctx.finalize()
   if o:o.close();os.replace(tmp,a.output)
  except BaseException:
   if o and not o.closed:o.close()
   if tmp and tmp.exists():tmp.unlink()
   raise
print('Verified plaintext SHA-256:',digest.hexdigest())
