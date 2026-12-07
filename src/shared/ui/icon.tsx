import { useColors, type ColorName } from './colors';
import { type LucideIcon } from './icons';

/** color·fill은 색 값이 아니라 색 이름(ColorName)을 받아, 라이트·다크에서 알맞은 색이 됩니다. */
type AppIconProps = {
  icon: LucideIcon;
  color: ColorName;
  fill?: ColorName;
  size?: number;
  strokeWidth?: number;
};

/** `icon: Icon`은 icon prop을 Icon이라는 이름으로 꺼냅니다. 대문자여야 JSX에서 컴포넌트로 쓸 수 있습니다. */
export const AppIcon = ({ icon: Icon, color, fill, size, strokeWidth }: AppIconProps) => {
  const colors = useColors();
  return (
    <Icon
      // 색 이름을 지금 모드(라이트·다크)의 실제 색 값으로 바꿉니다.
      color={colors[color]}
      // Lucide 아이콘은 선 그림이라 기본은 안을 채우지 않습니다.
      fill={fill ? colors[fill] : 'none'}
      size={size}
      strokeWidth={strokeWidth}
    />
  );
};
