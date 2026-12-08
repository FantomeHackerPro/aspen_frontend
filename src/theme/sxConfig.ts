import type { ThemeOptions } from '@mui/material/styles';

type SxConfig = NonNullable<ThemeOptions['unstable_sxConfig']>;

const lineClampStyle = Object.assign(
  (props: { lineClamp?: number }) => ({
    display: '-webkit-box',
    WebkitLineClamp: String(props.lineClamp),
    WebkitBoxOrient: 'vertical' as const,
    overflow: 'hidden',
  }),
  { filterProps: ['lineClamp'] },
);

const sxConfig: SxConfig = {
  lineClamp: {
    style: lineClampStyle,
  },
};

export default sxConfig;
