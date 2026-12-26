import { ImageSourcePropType } from 'react-native';
import { ItemMenu, Restoran } from '../data/models';

const RESTO_LAWEYAN_IMG = require('../assets/images/resto-laweyan.jpg');
const RESTO_BANJARSARI_IMG = require('../assets/images/resto-banjarsari.jpg');
const RESTO_KLIWON_IMG = require('../assets/images/resto-kliwon.jpg');
const MENU_JAWA_IMG = require('../assets/images/menu-jawa.jpg');
const MENU_SATE_IMG = require('../assets/images/menu-sate.jpg');
const MENU_KAFE_IMG = require('../assets/images/menu-kafe.jpg');

const DEFAULT_RESTORAN_MEDIA: Record<string, ImageSourcePropType> = {
  'resto-laweyan': RESTO_LAWEYAN_IMG,
  'resto-banjarsari': RESTO_BANJARSARI_IMG,
  'resto-kliwon': RESTO_KLIWON_IMG,
};

const DEFAULT_MENU_MEDIA_BY_RESTO: Record<string, ImageSourcePropType> = {
  'resto-laweyan': MENU_JAWA_IMG,
  'resto-banjarsari': MENU_SATE_IMG,
  'resto-kliwon': MENU_KAFE_IMG,
};

export function resolveRestoranImage(
  restoran: Pick<Restoran, 'id' | 'fotoUrl' | 'kategori'>,
): ImageSourcePropType {
  if (restoran.fotoUrl && restoran.fotoUrl.trim().length > 0) {
    return { uri: restoran.fotoUrl.trim() };
  }
  if (DEFAULT_RESTORAN_MEDIA[restoran.id]) {
    return DEFAULT_RESTORAN_MEDIA[restoran.id];
  }
  const kat = restoran.kategori.toLowerCase();
  if (kat.includes('sate') || kat.includes('bakar')) {
    return RESTO_BANJARSARI_IMG;
  }
  if (kat.includes('kafe') || kat.includes('kopi') || kat.includes('pasta')) {
    return RESTO_KLIWON_IMG;
  }
  return RESTO_LAWEYAN_IMG;
}

export function resolveMenuImage(
  menu: Pick<ItemMenu, 'restoranId' | 'fotoUrl' | 'kategori'>,
): ImageSourcePropType {
  if (menu.fotoUrl && menu.fotoUrl.trim().length > 0) {
    return { uri: menu.fotoUrl.trim() };
  }
  if (DEFAULT_MENU_MEDIA_BY_RESTO[menu.restoranId]) {
    return DEFAULT_MENU_MEDIA_BY_RESTO[menu.restoranId];
  }
  const kat = menu.kategori.toLowerCase();
  if (kat.includes('kopi') || kat.includes('pasta') || kat.includes('dessert')) {
    return MENU_KAFE_IMG;
  }
  if (kat.includes('sate') || kat.includes('bakar')) {
    return MENU_SATE_IMG;
  }
  return MENU_JAWA_IMG;
}
