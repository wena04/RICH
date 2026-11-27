import { Image, Text, View } from 'react-native';

import type { AccountType } from '@/src/domain/types';

// Original Rich account artwork (Assets.car): one per account type, and one per account kind
// (src/domain/accountKinds.ts) for accounts that remember theirs.
const TYPE_ICONS: Record<AccountType, number> = {
  cash: require('../../assets/images/accounts/xianjin.png'),
  bank: require('../../assets/images/accounts/yinhangka.png'),
  credit: require('../../assets/images/accounts/qtxinyongka.png'),
  stored_value: require('../../assets/images/accounts/qtchuzhi.png'),
  investment: require('../../assets/images/accounts/qtlicai.png'),
};

const KIND_ICONS: Record<string, number> = {
  yinhangka: require('../../assets/images/accounts/yinhangka.png'),
  vchat: require('../../assets/images/accounts/vchat.png'),
  xianjin: require('../../assets/images/accounts/xianjin.png'),
  alipay: require('../../assets/images/accounts/alipay.png'),
  QQqianb: require('../../assets/images/accounts/QQqianb.png'),
  jdjinr: require('../../assets/images/accounts/jdjinr.png'),
  gjj: require('../../assets/images/accounts/gjj.png'),
  baoxian: require('../../assets/images/accounts/baoxian.png'),
  qtzijin: require('../../assets/images/accounts/qtzijin.png'),
  qtxinyongka: require('../../assets/images/accounts/qtxinyongka.png'),
  huabei: require('../../assets/images/accounts/huabei.png'),
  jdbaitiao: require('../../assets/images/accounts/jdbaitiao.png'),
  jiebei: require('../../assets/images/accounts/jiebei.png'),
  qtxinyong: require('../../assets/images/accounts/qtxinyong.png'),
  gongjiaoka: require('../../assets/images/accounts/gongjiaoka.png'),
  fanka: require('../../assets/images/accounts/fanka.png'),
  vipka: require('../../assets/images/accounts/vipka.png'),
  yajin: require('../../assets/images/accounts/yajin.png'),
  gupiao: require('../../assets/images/accounts/gupiao.png'),
  jijin: require('../../assets/images/accounts/jijin.png'),
  qtchuzhi: require('../../assets/images/accounts/qtchuzhi.png'),
  qtlicai: require('../../assets/images/accounts/qtlicai.png'),
  gsyh: require('../../assets/images/accounts/gsyh.png'),
  jsyh: require('../../assets/images/accounts/jsyh.png'),
  nyyh: require('../../assets/images/accounts/nyyh.png'),
  zgyh: require('../../assets/images/accounts/zgyh.png'),
  jtyh: require('../../assets/images/accounts/jtyh.png'),
  zsyh: require('../../assets/images/accounts/zsyh.png'),
  ycyh: require('../../assets/images/accounts/ycyh.png'),
  msyh: require('../../assets/images/accounts/msyh.png'),
  pfyh: require('../../assets/images/accounts/pfyh.png'),
  gfyh: require('../../assets/images/accounts/gfyh.png'),
  gdyh: require('../../assets/images/accounts/gdyh.png'),
  hxyh: require('../../assets/images/accounts/hxyh.png'),
  payh: require('../../assets/images/accounts/payh.png'),
  qtyinhangka: require('../../assets/images/accounts/qtyinhangka.png'),
};

/**
 * US kinds have no original artwork: a disc in the brand's colour with its initials (not the
 * brand's logo), the size of the original round account art.
 */
const MONOGRAMS: Record<string, { label: string; color: string }> = {
  us_bank: { label: 'US', color: '#3B6FB6' },
  us_card: { label: 'US', color: '#5A4FCF' },
  us_venmo: { label: 'V', color: '#3D95CE' },
  us_paypal: { label: 'P', color: '#003087' },
  us_cashapp: { label: '$', color: '#00C244' },
  us_applecash: { label: 'AC', color: '#1C1C1E' },
  us_cash: { label: '$', color: '#3FB37F' },
  us_affirm: { label: 'A', color: '#4A4AF4' },
  us_klarna: { label: 'K', color: '#E8A0B4' },
  us_giftcard: { label: 'GC', color: '#E0632D' },
  us_robinhood: { label: 'R', color: '#00A85A' },
  us_fidelity: { label: 'F', color: '#368727' },
  us_schwab: { label: 'S', color: '#00A0DF' },
  us_chase: { label: 'C', color: '#117ACA' },
  us_boa: { label: 'BA', color: '#E31837' },
  us_wells: { label: 'WF', color: '#D71E28' },
  us_citi: { label: 'C', color: '#056DAE' },
  us_capone: { label: 'C1', color: '#004879' },
  us_usbank: { label: 'US', color: '#0C2074' },
  us_pnc: { label: 'P', color: '#EF7622' },
  us_td: { label: 'TD', color: '#2E8B3A' },
  us_discover: { label: 'D', color: '#F26F21' },
  us_ally: { label: 'A', color: '#650360' },
  us_sofi: { label: 'S', color: '#00A2C7' },
  us_chime: { label: 'C', color: '#1EC677' },
  us_amex: { label: 'AX', color: '#2E77BC' },
  us_applecard: { label: 'AC', color: '#8E8E93' },
  us_otherbank: { label: '$', color: '#5B7FA6' },
  us_othercard: { label: '$', color: '#7A6FB0' },
};

export function AccountIcon({ type, icon, size = 22 }: { type: AccountType; icon?: string | null; size?: number }) {
  const monogram = icon ? MONOGRAMS[icon] : undefined;
  if (monogram) {
    return (
      <View
        accessible={false}
        style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: monogram.color }}
      >
        <Text
          allowFontScaling={false}
          style={{ color: '#FFFFFF', fontWeight: '700', fontSize: size * (monogram.label.length > 1 ? 0.36 : 0.48), includeFontPadding: false }}
        >
          {monogram.label}
        </Text>
      </View>
    );
  }
  return (
    <Image
      source={(icon && KIND_ICONS[icon]) || TYPE_ICONS[type] || TYPE_ICONS.cash}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessible={false}
    />
  );
}
