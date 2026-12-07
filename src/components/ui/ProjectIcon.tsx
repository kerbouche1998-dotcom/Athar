import {
  BookOpen,
  Briefcase,
  Code2,
  Folder,
  Heart,
  Home,
  Layers,
  ShoppingBag,
  Star,
  Target,
} from 'lucide-react';

export const PROJECT_ICON_OPTIONS = [
  'briefcase',
  'home',
  'book',
  'folder',
  'star',
  'target',
  'heart',
  'layers',
  'code',
  'shopping',
] as const;

export function ProjectIcon({
  icon,
  className = 'w-4 h-4',
  color,
}: {
  icon: string;
  className?: string;
  color?: string;
}) {
  const style = color ? { color } : undefined;
  switch (icon) {
    case 'briefcase':
      return <Briefcase className={className} style={style} />;
    case 'home':
      return <Home className={className} style={style} />;
    case 'book':
      return <BookOpen className={className} style={style} />;
    case 'star':
      return <Star className={className} style={style} />;
    case 'target':
      return <Target className={className} style={style} />;
    case 'heart':
      return <Heart className={className} style={style} />;
    case 'layers':
      return <Layers className={className} style={style} />;
    case 'code':
      return <Code2 className={className} style={style} />;
    case 'shopping':
      return <ShoppingBag className={className} style={style} />;
    default:
      return <Folder className={className} style={style} />;
  }
}
