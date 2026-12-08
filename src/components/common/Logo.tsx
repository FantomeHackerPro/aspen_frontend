import { Link, SvgIcon, SvgIconProps, Typography, typographyClasses } from '@mui/material';
import { rootPaths } from 'routes/paths';

interface LogoProps extends SvgIconProps {
  showName?: boolean;
}

const Logo = ({ sx, showName = true, ...rest }: LogoProps) => {
  return (
    <Link
      href={rootPaths.root}
      underline="none"
      sx={{
        display: 'flex',
        alignItems: 'center',
        '&:hover': {
          [`& .${typographyClasses.root}`]: {
            backgroundPosition: ({ direction }) => (direction === 'rtl' ? 'right' : 'left'),
          },
        },
      }}
    >
      <SvgIcon
        viewBox="0 0 32 32"
        sx={{
          height: 32,
          width: 32,
          color: 'primary.main',
          ...sx,
        }}
        {...rest}
      >
        <rect width="32" height="32" rx="7" fill="currentColor" />
        <path d="M5 24L13 9L18 18L22 11L27 24H5Z" fill="#fff" fillOpacity="0.95" />
        <path d="M13 24L16 17L19 24H13Z" fill="#7DB1F5" />
      </SvgIcon>
      {showName && (
        <Typography
          sx={{
            color: 'text.secondary',
            fontWeight: 'medium',
            fontSize: 29.5,
            lineHeight: 1,
            margin: 1,
            marginLeft: 0.625,
            letterSpacing: '-.8px',
            background: ({ vars }) =>
              `linear-gradient(100.06deg, ${vars.palette.primary.main} 6.97%, ${vars.palette.primary.light} 49.36%, ${vars.palette.text.secondary} 87.87%);`,
            backgroundSize: '240% 100%',
            backgroundPosition: 'right',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            transition: 'background-position .3s cubic-bezier(0.8, 0.63, .5, 1)',
          }}
        >
          aspen
        </Typography>
      )}
    </Link>
  );
};

export default Logo;
