# LinkBayar — Deploy Testnet

Tanggal: 2026-12-10T22:52:36.696Z (UTC)
Jaringan: Stellar Testnet — https://soroban-testnet.stellar.org
Token: tUSDC SAC `CCSBDPEOS5SG34TNKQHPABIP3RYGXFHY2PXCTP5XIEFG4FNC4TSFGE6S`
Deployer/admin: `GDMLEAO6RGKJLJWAT4OOFMA5ZZKAPL5J3BRMND3LOQERSV6VP6ME6AUO`
Creator: `GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG`
Buyer: `GBNC24ZFLDSEVQUORLR2XDL3NRFXNQED4YAUSAUPL6QP635TC2FSF5E2`

Melanjutkan deploy yang sudah ada — Contract ID: `CCRIN46EZ42F56BB3UY7DC5K467B5ELXYHFF6FYDP2O3FTKVL5LZGPZZ`
Upload tx (sebelumnya): `6c9603f6c143f4681be3382d278303840e2a485aeba75cd325e288a9d30b6bb2`
Create tx (sebelumnya): `fa447323dc27b2811e02070eadbb712dc8c2e726f59e2991cecbcb5ded54589a`
Initialize tx (sebelumnya): `8b72d9a7294c8e424afe469878a2f4dc0e980aacc093b6f0fc3747e57cec555f`
create_link tx (sebelumnya): `5daa3e2aa76ecf3bd4a4d02481bc2ede2e3116d48776cbbc57c02082ae7654df` — link id: 1
Explorer: https://stellar.expert/explorer/testnet/contract/CCRIN46EZ42F56BB3UY7DC5K467B5ELXYHFF6FYDP2O3FTKVL5LZGPZZ

== 5. get_link(1) sebelum bayar: {"buyer":null,"creator":"GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG","paid_at":"0","price":"10000000","release_after":"0","status":["Open"],"title":"Ebook Strategi Jualan"} ==

== 6. pay(buyer, 1) ==
pay tx: `63f182ed2955af730872a2745f6fc469fdc933b8d33aee15721095b8105ea869`

== 7. get_link(1) setelah bayar: {"buyer":"GBNC24ZFLDSEVQUORLR2XDL3NRFXNQED4YAUSAUPL6QP635TC2FSF5E2","creator":"GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG","paid_at":"1796943166","price":"10000000","release_after":"1797029566","status":["Paid"],"title":"Ebook Strategi Jualan"} ==

== 8. confirm_release(buyer, 1) ==
confirm_release tx: `41abff06407cbadd2fb985a4827c9904d3633a0d487bdae2708be76f4fa29374`

== 9. get_link(1) akhir: {"buyer":"GBNC24ZFLDSEVQUORLR2XDL3NRFXNQED4YAUSAUPL6QP635TC2FSF5E2","creator":"GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG","paid_at":"1796943166","price":"10000000","release_after":"1797029566","status":["Released"],"title":"Ebook Strategi Jualan"} ==

Saldo tUSDC creator: 1.0000000
Saldo tUSDC buyer: 999.0000000

Alur penuh create -> pay -> confirm_release BERHASIL di testnet.

---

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

---

## timeout_release live (instance tes 90 detik, Circle USDC)

Upload WASM varian tes tx: `c1d0cd528715fa4eba951149523e745bae01a3a289711ca7b1acd19314247ee3`
Create tx: `6edcc2d11a68841593ca57b41cba4ad940dde376c7ee16181cee80acef3cf299`
**Contract ID (instance tes timeout 90 dtk): `CAGK42HJYBSAEJJPH6GZPUTF34GEMX34K6DFLYWYV5E3G2TTVFA67HSP`**
initialize tx: `3fdc2f1fa16823ab379aed1510726ff2a83922d0d6b27a50b2309f19dc57ecc3`
create_link -> id 1, tx `e76e60be9d76e229a16d00d9f6d804c81fb56ce3dca02e9a0924be9bb4a8c654`
Saldo USDC creator sebelum: 2.0000000, buyer: 8.0000000
pay(buyer, 1) tx: `1f0dda3f167520f3074cb68f020912b33912ccaa71d1f218469638cfb1ac1235`
timeout_release terlalu dini: DITOLAK sesuai desain (simulasi error)
Menunggu 100 detik melewati timeout 90 detik...
timeout_release(1) oleh pihak ketiga (admin/deployer) tx: `bfd8e25a8e9fb9961b4ee0fef1179b95c04d027faeb34994894157d364f522f1`
get_link(1) akhir: {"buyer":"GBNC24ZFLDSEVQUORLR2XDL3NRFXNQED4YAUSAUPL6QP635TC2FSF5E2","creator":"GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG","paid_at":"1797359198","price":"10000000","release_after":"1797359288","status":["Released"],"title":"Tes Timeout 90 Detik"}
Saldo USDC creator sesudah: 3.0000000, buyer: 7.0000000

timeout_release TERBUKTI LIVE. Catatan jujur: instance tes memakai timeout 90 detik; kontrak produksi 24 jam, jalur kode identik.
