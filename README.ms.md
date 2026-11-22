<div align="center">

<img src="docs/logo.png" width="96" alt="Logo Hash Hunters: raksasa piksel hijau bermahkota emas">

# Hash Hunters

**JRPG kecil dalam pelayar di mana setiap raksasa menetas daripada hash blok sebenar Ethereum Sepolia.**

**[▶ Main](https://aimanmalib.github.io/hash-hunters/)** · [English](README.md)

Oleh Aiman Malib · Sasa Teguh · Dibina untuk JRPG Crypto Browser Games Jam di DoraHacks (20–22 Nov 2026)

</div>

## Ringkasnya

- **Rangkaian ialah pereka tingkat.** Setiap tingkat ialah satu blok sebenar, dan hashnya menjadi raksasa.
- **Masa blok ialah mana anda.** Blok baharu memberi anda gas, tetapi turut mengecas serangan luar giliran raksasa.
- **Tiada persediaan.** Tiada dompet, tiada daftar, tiada dana ujian. Boleh dimain di telefon.
- **Larian boleh dikongsi.** Pautan cabaran memberi kawan blok dan raksasa yang sama.
- **Dua bahasa.** Tukar BM / EN di skrin utama.

## Cara bermain

1. Tekan **Mula larian langsung**. Tingkat 1 ialah blok Sepolia terbaharu, tingkat 2 blok seterusnya, dan begitulah.
2. Pilih arahan setiap giliran:

   | Arahan | Kos | Kesan |
   | --- | --- | --- |
   | Serang | percuma | Pukulan biasa |
   | Hash Strike | 2 gas | Pukulan elemen, kerosakan berganda jika elemen anda menang |
   | HODL | percuma | Bertahan (kerosakan 60 % kurang) dan pulih 10 % |
   | Fork | 1 gas | Tukar elemen anda kepada yang menewaskan raksasa |
   | Ubat | 1 ubat | Pulih 50 % |
   | Serangan 51% | tangki penuh | Kerosakan besar, menembusi pertahanan |

3. Selepas setiap tingkat, pilih satu daripada tiga ganjaran. Setiap tingkat ke-5 ialah bos **Validator**.
4. Jika anda menamatkan tingkat sebelum bloknya wujud, tunggu Sepolia melombongnya.

## Bahagian kripto

Permainan hanya membaca data rangkaian awam. Ia tidak pernah meminta dompet, tandatangan, kelulusan atau transaksi.

| Data rangkaian | Kesan dalam permainan |
| --- | --- |
| Hash blok | Nama, sprite, elemen dan statistik raksasa |
| Blok baharu (lebih kurang setiap 12 s) | Anda +1 gas; raksasa +1 cas FRONT-RUN, menyerang luar giliran pada 3 |
| Kepenuhan blok | ≥ 60 %: raksasa ATK +25 %. ≤ 25 %: anda pulih 20 % |
| Bilangan transaksi | Menambah HP raksasa |
| Hash mengandungi `dead`, `beef`, `cafe` … | Raksasa legenda |
| Hash berakhir `00` | Raksasa emas berkilat |

Rangkaian: Ethereum Sepolia (testnet) melalui RPC awam dengan failover. Jika semua RPC gagal, permainan beralih ke rangkaian simulasi dan menyatakannya di skrin.

Butiran penuh (ujian, had, aset, lesen): [README.md](README.md).
