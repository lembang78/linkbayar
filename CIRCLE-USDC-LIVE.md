## Circle USDC live + dispute (16 Dec 2026)

Issuer Circle testnet (docs Circle): `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`
SAC turunan SDK: `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` — cocok dengan SAC publik: true
Kontrak lama `CCRIN46EZ42F56BB3UY7DC5K467B5ELXYHFF6FYDP2O3FTKVL5LZGPZZ` masih hidup di testnet, get_link(1): {"buyer":"GBNC24ZFLDSEVQUORLR2XDL3NRFXNQED4YAUSAUPL6QP635TC2FSF5E2","creator":"GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG","paid_at":"1796943166","price":"10000000","release_after":"1797029566","status":["Released"],"title":"Ebook Strategi Jualan"}

Trustline USDC deployer/admin: dibuat, tx `fdc6ab142f1595557fdbff2429d1261e61fe330a62388dee1f8c43b70d496c00`
Trustline USDC creator: dibuat, tx `58a2ea1903b4d9890e10c9f8a836f932d6fbb5a304c0cd92a8c0366fa8900dbc`
Trustline USDC buyer: dibuat, tx `45589253864f42759770948499de947587d374f86cc20e2c26122f7c993b4869`
Saldo USDC buyer 0 < 5, tukar XLM testnet -> USDC via SDEX path payment...
Path payment XLM->10 USDC tx: `bc00d8be343d657429d096e6f70c3f6840af73bdec9162d78ebb57a1ea49fb1b`
Saldo USDC buyer sekarang: 10
Saldo USDC creator sekarang: 0

Upload WASM tx: `dbd90e633d2dc3ececcf7dd94adf1b67a1a908781a97beef70fde31a34db8a7b` (hash 004b84407a27bbef70057eed1e8e41cefcb7e6c9e8116aa8f114f58f8fe84c68)
Create tx: `d3b1aa0040b4e6715e80d19c40dbd2f863fe65b039270666d1cc2174cd815de8`
**Contract ID (Circle USDC): `CBSUKX5URL65JVVXGLGTOSENG23CREFLG66PA4SOIOSXJ7ZIENL64BD5`**
Explorer: https://stellar.expert/explorer/testnet/contract/CBSUKX5URL65JVVXGLGTOSENG23CREFLG66PA4SOIOSXJ7ZIENL64BD5
initialize(admin, Circle USDC SAC) tx: `7a23c9e84ffac0ecbe2df59d38eddac1063ac289afb70a4f6f16076406cb0e1e`

### Dispute -> refund
create_link "Ebook Strategi Jualan (Circle USDC)" -> id 1, tx `06cc5553bfff12a6b637eec52974cae735607b2884c3397faab24e2e3e6c8972`
pay(buyer, 1) 1 USDC tx: `73d945af11f792a633353d59217ce763a6168e6912a18c1d2abf45ba81fceff3`
dispute(buyer, 1) tx: `722092faae156bcc9e8288603a8f65a18e10d367b18d2ae34d225e5c56554861`
get_link(1) setelah dispute: {"buyer":"GBNC24ZFLDSEVQUORLR2XDL3NRFXNQED4YAUSAUPL6QP635TC2FSF5E2","creator":"GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG","paid_at":"1797359088","price":"10000000","release_after":"1797445488","status":["Disputed"],"title":"Ebook Strategi Jualan (Circle USDC)"}
resolve_dispute(admin, 1, refund=true) tx: `b1d1025678dfd7fb82c24492260e4d53a499864fef42b6927acf2e0f2ce69bba`
get_link(1) akhir (harus Refunded): {"buyer":"GBNC24ZFLDSEVQUORLR2XDL3NRFXNQED4YAUSAUPL6QP635TC2FSF5E2","creator":"GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG","paid_at":"1797359088","price":"10000000","release_after":"1797445488","status":["Refunded"],"title":"Ebook Strategi Jualan (Circle USDC)"}
Saldo USDC buyer: 10, creator: 0

### Dispute -> release ke kreator
create_link "Template Konten UMKM (Circle USDC)" -> id 2, tx `67acf531417e9bf2b8184c29aaf907c0c3b159e4a299e26c4a0ded24beea8842`
pay(buyer, 2) 1 USDC tx: `b1de930d1b73d36e61e6bc0c0ba90283368f3b7ab06fd84a006026fc4ab775e2`
dispute(buyer, 2) tx: `6af23a8c5189d02c21ef67b031ea3517048745f0ae34bf10cfb2c69b8220e7d1`
resolve_dispute(admin, 2, refund=false) tx: `ee2248c2916e9aabf137454cddc89889ee586f73dba6c6e7015954c7ec98d497`
get_link(2) akhir (harus Released): {"buyer":"GBNC24ZFLDSEVQUORLR2XDL3NRFXNQED4YAUSAUPL6QP635TC2FSF5E2","creator":"GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG","paid_at":"1797359118","price":"10000000","release_after":"1797445518","status":["Released"],"title":"Template Konten UMKM (Circle USDC)"}
Saldo USDC buyer: 9, creator: 1

### Happy path confirm_release (Circle USDC)
create_link "Kelas Mini: Jualan di WhatsApp" -> id 3, tx `4e2f246da75eeb8b03b8544c58f6101df969182cb22c414f639881cd32ab15c7`
pay(buyer, 3) 1 USDC tx: `8ad64bea7a054a20cff178e96268b8cb383f1f95688b3ba713afcd07beab50f1`
confirm_release(buyer, 3) tx: `7ba5e91e096f4e6159276f864876999f01919b90f629be263a74897fe686bc0a`
get_link(3) akhir (harus Released): {"buyer":"GBNC24ZFLDSEVQUORLR2XDL3NRFXNQED4YAUSAUPL6QP635TC2FSF5E2","creator":"GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG","paid_at":"1797359143","price":"10000000","release_after":"1797445543","status":["Released"],"title":"Kelas Mini: Jualan di WhatsApp"}
Saldo USDC buyer: 8, creator: 2

SEMUA ALUR CIRCLE USDC + DISPUTE BERHASIL di testnet.
