import React, { useEffect, useState } from 'react';
import { DetailPermintaanScreen } from './DetailPermintaanScreen';
import { PermintaanMasukScreen } from './PermintaanMasukScreen';

interface ReservasiMitraScreenProps {
  restoranId: string;
}

/**
 * Tab "Reservasi" mitra: daftar Permintaan Masuk -> Detail Permintaan.
 */
export function ReservasiMitraScreen({
  restoranId,
}: ReservasiMitraScreenProps): React.JSX.Element {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Tutup detail saat mitra berpindah restoran.
  useEffect(() => {
    setSelectedId(null);
  }, [restoranId]);

  if (selectedId) {
    return (
      <DetailPermintaanScreen
        reservasiId={selectedId}
        restoranId={restoranId}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  return (
    <PermintaanMasukScreen
      restoranId={restoranId}
      onSelectReservasi={setSelectedId}
    />
  );
}
