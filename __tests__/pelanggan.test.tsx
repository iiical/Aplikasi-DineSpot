import React from 'react';
import ReactTestRenderer, { ReactTestInstance } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DineSpotProvider } from '../src/context/DineSpotContext';
import { createDineSpotRepo } from '../src/services/dineSpotClient';
import { DEMO_DEFAULT_PASSWORD } from '../src/data/seedData';
import { PelangganNavigator } from '../src/screens/pelanggan/PelangganNavigator';
import { FormReservasiScreen } from '../src/screens/pelanggan/FormReservasiScreen';
import { DetailReservasiScreen } from '../src/screens/pelanggan/DetailReservasiScreen';

// Gunakan tanggal masa depan agar slot seed tetap dianggap slot masa depan pada pengujian.
const TEST_BASE_DATE = new Date('2099-01-10T10:00:00+07:00');

jest.setTimeout(20000);

function collectText(node: ReactTestInstance): string {
  return node.children
    .map(child => (typeof child === 'string' ? child : collectText(child)))
    .join(' ');
}

async function renderWithProvider(
  element: React.ReactElement,
  repo = createDineSpotRepo({ baseDate: TEST_BASE_DATE }),
) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}>
        <DineSpotProvider repository={repo}>{element}</DineSpotProvider>
      </SafeAreaProvider>,
    );
  });
  return { renderer: renderer!, repo };
}

describe('Mode Pelanggan UI (F02, F03, F04)', () => {
  test('Menampilkan tampilan loading awal (Splash) lalu masuk ke layar Jelajah', async () => {
    const { renderer } = await renderWithProvider(
      <PelangganNavigator initialSplashMs={150} />,
    );

    expect(
      renderer.root.findByProps({ testID: 'app-splash-loading' }),
    ).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 220));
    });

    expect(
      renderer.root.findByProps({ testID: 'resto-card-resto-laweyan' }),
    ).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });

  test('F02: Jelajah pencarian case-insensitive, filter gabungan, dan Detail Restoran', async () => {
    const { renderer } = await renderWithProvider(
      <PelangganNavigator initialSplashMs={0} />,
    );
    const root = renderer.root;

    // Ketiga restoran Surakarta muncul di awal
    expect(root.findByProps({ testID: 'resto-card-resto-laweyan' })).toBeTruthy();
    expect(root.findByProps({ testID: 'resto-card-resto-banjarsari' })).toBeTruthy();
    expect(root.findByProps({ testID: 'resto-card-resto-kliwon' })).toBeTruthy();

    // Pencarian sebagian nama case-insensitive
    const searchInput = root.findByProps({ testID: 'jelajah-search-input' });
    await ReactTestRenderer.act(async () => {
      searchInput.props.onChangeText('SELAT');
    });
    expect(root.findByProps({ testID: 'resto-card-resto-laweyan' })).toBeTruthy();
    expect(root.findAllByProps({ testID: 'resto-card-resto-kliwon' })).toHaveLength(0);

    // Kombinasi filter yang menghasilkan empty state
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'filter-kecamatan-Banjarsari' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'jelajah-empty-state' })).toBeTruthy();

    // Reset filter -> masuk ke Detail Restoran
    await ReactTestRenderer.act(async () => {
      searchInput.props.onChangeText('');
      root.findByProps({ testID: 'filter-kecamatan-semua' }).props.onPress();
    });

    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'resto-card-resto-laweyan' }).props.onPress();
    });

    const allText = collectText(root);
    expect(allText).toContain('Dapur Selat Laweyan');
    expect(allText).toContain('10:00');
    expect(allText).toContain('21:30');
    expect(allText).toContain('Selat Solo Daging Has');
    expect(allText).toContain('Rp34.000');

    // Kembali ke Jelajah melalui stack navigation -> kartu Jelajah tampil lagi
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'detail-resto-back-btn' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'resto-card-resto-laweyan' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });

  test('F03: Form Reservasi validasi catatan 250 karakter & pertahankan isian saat slot penuh', async () => {
    const repo = createDineSpotRepo({ baseDate: TEST_BASE_DATE });
    await repo.login('budi@dinespot.id', DEMO_DEFAULT_PASSWORD);

    // Alokasikan meja VIP kapasitas 8 (meja-l5) pada slot-l-d1-3 sehingga kapasitas terbesar tersisa = 6
    const snapshot = repo.getSnapshot();
    const fullTables = snapshot.tables;
    fullTables.alokasi.push({
      id: 'alok-vip-busy',
      reservasiId: 'res-vip-busy',
      mejaId: 'meja-l5',
      slotId: 'slot-l-d1-3',
      status: 'AKTIF',
      dialokasikanPada: '2099-01-10T10:00:00.000Z',
      dilepasPada: null,
    });
    await repo.importSnapshotJson(
      JSON.stringify({
        schemaVersion: 1,
        savedAt: '2099-01-10T10:00:00.000Z',
        tables: fullTables,
        sesiAktif: snapshot.sesiAktif,
      }),
    );

    const onSuccess = jest.fn();
    const { renderer } = await renderWithProvider(
      <FormReservasiScreen
        restoranId="resto-laweyan"
        onBack={jest.fn()}
        onSuccess={onSuccess}
        onRequestLogin={jest.fn()}
      />,
      repo,
    );
    const root = renderer.root;

    // Pilih tanggal besok (2099-01-11) & pilih slot-l-d1-3 saat jumlah tamu masih 2
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'date-chip-2099-01-11' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'slot-option-slot-l-d1-3' }).props.onPress();
      root.findByProps({ testID: 'catatan-input' }).props.onChangeText('a'.repeat(251));
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'submit-reservasi-btn' }).props.onPress();
    });

    expect(
      collectText(root.findByProps({ testID: 'form-reservasi-error' })),
    ).toContain('250 karakter');
    expect(onSuccess).not.toHaveBeenCalled();

    // Perbaiki catatan dan naikkan tamu ke 7 -> slot-l-d1-3 penuh untuk 7 tamu (kapasitas sisa maks 6)
    const catatanValid = 'Mohon meja dekat jendela';
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'catatan-input' }).props.onChangeText(catatanValid);
      root.findByProps({ testID: 'tamu-input' }).props.onChangeText('7');
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'submit-reservasi-btn' }).props.onPress();
    });

    // Isian tetap dipertahankan dan rekomendasi slot lain muncul
    expect(root.findByProps({ testID: 'tamu-input' }).props.value).toBe('7');
    expect(root.findByProps({ testID: 'catatan-input' }).props.value).toBe(
      catatanValid,
    );
    expect(
      root.findByProps({ testID: 'form-reservasi-alternatif-slot' }),
    ).toBeTruthy();

    // Pilih slot alternatif slot-l-d1-4 yang masih punya meja-l5 (kapasitas 8) lalu submit -> sukses
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'slot-option-slot-l-d1-4' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'submit-reservasi-btn' }).props.onPress();
    });

    expect(onSuccess).toHaveBeenCalledTimes(1);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });

  test('F04: Riwayat hanya menampilkan reservasi user login & kode kedatangan hanya tampil saat DIKONFIRMASI', async () => {
    const repo = createDineSpotRepo({ baseDate: TEST_BASE_DATE });
    await repo.login('budi@dinespot.id', DEMO_DEFAULT_PASSWORD);

    const { renderer } = await renderWithProvider(
      <PelangganNavigator initialSplashMs={0} />,
      repo,
    );
    const root = renderer.root;

    // Pindah ke tab Riwayat
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'tab-riwayat' }).props.onPress();
    });

    // Reservasi milik Budi muncul (res-seed-1 DIKONFIRMASI, res-seed-3 KUNJUNGAN_TERCATAT)
    // Reservasi milik Siti (res-seed-2) tidak boleh muncul
    expect(root.findByProps({ testID: 'riwayat-card-res-seed-1' })).toBeTruthy();
    expect(root.findAllByProps({ testID: 'riwayat-card-res-seed-2' })).toHaveLength(0);
    expect(
      collectText(root.findByProps({ testID: 'kode-kedatangan-res-seed-1' })),
    ).toContain('DS-LWY101');

    // Segarkan status di Riwayat
    await ReactTestRenderer.act(async () => {
      await root.findByProps({ testID: 'riwayat-segarkan-btn' }).props.onPress();
    });

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });

    // Cek DetailReservasiScreen untuk status MENUNGGU: kode kedatangan belum ditampilkan
    await repo.login('siti@dinespot.id', DEMO_DEFAULT_PASSWORD);
    const { renderer: detailRenderer } = await renderWithProvider(
      <DetailReservasiScreen reservasiId="res-seed-2" onBack={jest.fn()} />,
      repo,
    );
    expect(
      detailRenderer.root.findAllByProps({
        testID: 'detail-kode-kedatangan-card',
      }),
    ).toHaveLength(0);
    expect(
      detailRenderer.root.findByProps({ testID: 'detail-menunggu-info' }),
    ).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      detailRenderer.unmount();
    });
  });

  test('F01: Layar Akun, ganti akun Pelanggan dan akun Mitra tetap terpisah tanpa mode hybrid', async () => {
    const { renderer } = await renderWithProvider(
      <PelangganNavigator initialSplashMs={0} />,
    );
    const root = renderer.root;

    // Buka tab Akun saat belum login, buka daftar demo, masuk sebagai Budi (Pelanggan)
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'tab-akun' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'toggle-demo-accounts-btn' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await root.findByProps({ testID: 'demo-login-budi' }).props.onPress();
    });

    // Pastikan tidak ada pengalih mode hybrid dan Jelajah tampil untuk akun Pelanggan
    expect(
      root.findAllByProps({ testID: 'akun-mode-switcher-card' }),
    ).toHaveLength(0);
    expect(
      root.findByProps({ testID: 'resto-card-resto-laweyan' }),
    ).toBeTruthy();

    // Buka Akun dan ganti ke akun Raka (Mitra) -> langsung tersambung ke MitraNavigator
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'tab-akun' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'akun-ganti-akun-toggle' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await root.findByProps({ testID: 'switch-to-raka' }).props.onPress();
    });

    expect(
      root.findByProps({ testID: 'tab-mitra-reservasi' }),
    ).toBeTruthy();
    expect(
      root.findByProps({ testID: 'tab-mitra-pengaturan' }),
    ).toBeTruthy();
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'tab-mitra-pengaturan' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'segmen-meja' })).toBeTruthy();
    expect(root.findByProps({ testID: 'segmen-slot' })).toBeTruthy();
    expect(root.findByProps({ testID: 'segmen-menu' })).toBeTruthy();
    expect(collectText(root)).toContain('Dapur Selat Laweyan');

    // Ganti kembali ke Mode Pelanggan melalui modal-pindah-mode-btn di MitraNavigator
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'header-account-btn' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await root.findByProps({ testID: 'modal-pindah-mode-btn' }).props.onPress();
    });
    expect(
      root.findByProps({ testID: 'resto-card-resto-laweyan' }),
    ).toBeTruthy();

    // Kembali ke mode mitra via AkunScreen lalu ganti akun ke Siti
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'tab-akun' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await root.findByProps({ testID: 'akun-pindah-mode-btn' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'header-account-btn' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await root.findByProps({ testID: 'modal-switch-siti' }).props.onPress();
    });
    expect(
      root.findByProps({ testID: 'resto-card-resto-laweyan' }),
    ).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });

  test('F01 UI: Tab Daftar membedakan Pelanggan vs Mitra Restoran & langsung masuk mode Mitra', async () => {
    const { renderer, repo } = await renderWithProvider(
      <PelangganNavigator initialSplashMs={0} />,
    );
    const root = renderer.root;

    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'tab-akun' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'auth-tab-daftar' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'register-role-mitra' }).props.onPress();
    });

    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'auth-nama-input' }).props.onChangeText('Andi Kusuma');
      root.findByProps({ testID: 'auth-telp-input' }).props.onChangeText('081233334444');
      root.findByProps({ testID: 'auth-email-input' }).props.onChangeText('andi@resto.id');
      root.findByProps({ testID: 'auth-password-input' }).props.onChangeText('secret123');
      root.findByProps({ testID: 'mitra-reg-nama-resto' }).props.onChangeText('Soto Segar Andi');
      root.findByProps({ testID: 'mitra-reg-alamat' }).props.onChangeText('Jl. Adi Sucipto No. 12');
    });

    await ReactTestRenderer.act(async () => {
      await root.findByProps({ testID: 'auth-submit-btn' }).props.onPress();
    });

    expect(repo.getSnapshot().sesiAktif?.modeAktif).toBe('MITRA');
    expect(collectText(root)).toContain('Soto Segar Andi');
    expect(root.findByProps({ testID: 'tab-mitra-reservasi' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });
});
