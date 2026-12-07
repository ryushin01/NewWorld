// 앱이 쓰는 아이콘 목록입니다. lucide-react-native를 패키지 입구에서 가져오면 아이콘 4,712개가 모두
// 번들에 들어가고(Metro는 쓰지 않는 내보내기를 빼지 않음, 약 2.1MB) 앱을 열 때 그 모듈을 모두 실행합니다.
// 그래서 쓰는 것만 하나씩 가져옵니다. 새 아이콘은 여기에 더하고 '@/shared/ui'에서 가져옵니다.
// 패키지 입구에서 값으로 가져오면 ESLint가 막습니다(eslint.config.js).

/** `export { default as 이름 } from`은 그 파일의 기본 내보내기를 이 이름으로 다시 내보냅니다. */
export { default as ArrowDown } from 'lucide-react-native/icons/arrow-down';
export { default as ArrowLeft } from 'lucide-react-native/icons/arrow-left';
export { default as ArrowRight } from 'lucide-react-native/icons/arrow-right';
export { default as ArrowUp } from 'lucide-react-native/icons/arrow-up';
export { default as BadgeCheck } from 'lucide-react-native/icons/badge-check';
export { default as BookOpen } from 'lucide-react-native/icons/book-open';
export { default as Camera } from 'lucide-react-native/icons/camera';
export { default as Check } from 'lucide-react-native/icons/check';
export { default as ChevronRight } from 'lucide-react-native/icons/chevron-right';
export { default as CloudOff } from 'lucide-react-native/icons/cloud-off';
export { default as Compass } from 'lucide-react-native/icons/compass';
export { default as Copy } from 'lucide-react-native/icons/copy';
export { default as Crown } from 'lucide-react-native/icons/crown';
export { default as DoorOpen } from 'lucide-react-native/icons/door-open';
export { default as ExternalLink } from 'lucide-react-native/icons/external-link';
export { default as Footprints } from 'lucide-react-native/icons/footprints';
export { default as Ghost } from 'lucide-react-native/icons/ghost';
export { default as Globe } from 'lucide-react-native/icons/globe';
export { default as Heart } from 'lucide-react-native/icons/heart';
export { default as ImagePlus } from 'lucide-react-native/icons/image-plus';
export { default as KeyRound } from 'lucide-react-native/icons/key-round';
export { default as Landmark } from 'lucide-react-native/icons/landmark';
export { default as Layers } from 'lucide-react-native/icons/layers';
export { default as ListChecks } from 'lucide-react-native/icons/list-checks';
export { default as LocateFixed } from 'lucide-react-native/icons/locate-fixed';
export { default as Lock } from 'lucide-react-native/icons/lock';
export { default as Mail } from 'lucide-react-native/icons/mail';
export { default as Map } from 'lucide-react-native/icons/map';
export { default as MapPin } from 'lucide-react-native/icons/map-pin';
export { default as Medal } from 'lucide-react-native/icons/medal';
export { default as Plus } from 'lucide-react-native/icons/plus';
export { default as RefreshCw } from 'lucide-react-native/icons/refresh-cw';
export { default as Route } from 'lucide-react-native/icons/route';
export { default as Share2 } from 'lucide-react-native/icons/share-2';
export { default as Sparkles } from 'lucide-react-native/icons/sparkles';
export { default as Square } from 'lucide-react-native/icons/square';
export { default as Star } from 'lucide-react-native/icons/star';
export { default as Trash2 } from 'lucide-react-native/icons/trash-2';
export { default as TreePalm } from 'lucide-react-native/icons/tree-palm';
export { default as TriangleAlert } from 'lucide-react-native/icons/triangle-alert';
export { default as Trophy } from 'lucide-react-native/icons/trophy';
export { default as UserRound } from 'lucide-react-native/icons/user-round';
export { default as X } from 'lucide-react-native/icons/x';
export { default as XCircle } from 'lucide-react-native/icons/x-circle';
/** 타입만 다시 내보내는 것은 번들에 코드를 남기지 않아 패키지 입구에서 가져와도 됩니다. */
export type { LucideIcon } from 'lucide-react-native';
