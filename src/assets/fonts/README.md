# Plus Jakarta Sans Font Assets

5 file font statis `.ttf` resmi (Google Fonts, `Plus Jakarta Sans` v12) sudah terbundel di:

- `src/assets/fonts/`
- `android/app/src/main/assets/fonts/`
- `ios/DineSpot/Info.plist` (`UIAppFonts`) & `ios/DineSpot.xcodeproj/project.pbxproj`

Daftar file:
- `PlusJakartaSans-Regular.ttf` (400)
- `PlusJakartaSans-Medium.ttf` (500)
- `PlusJakartaSans-SemiBold.ttf` (600)
- `PlusJakartaSans-Bold.ttf` (700)
- `PlusJakartaSans-ExtraBold.ttf` (800)

Setelah perubahan native asset font ini, lakukan **rebuild** aplikasi Android/iOS (bukan sekadar Fast Refresh / Metro reload) agar font benar-benar ikut masuk ke binary aplikasi.
