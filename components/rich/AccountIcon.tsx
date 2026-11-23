import { Image } from 'react-native';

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

export function AccountIcon({ type, icon, size = 22 }: { type: AccountType; icon?: string | null; size?: number }) {
  return (
    <Image
      source={(icon && KIND_ICONS[icon]) || TYPE_ICONS[type] || TYPE_ICONS.cash}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessible={false}
    />
  );
}
