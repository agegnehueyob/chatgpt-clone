import { ChevronDown, Menu, UserRound } from 'lucide-react';
import styles from './ChatHeader.module.css';

export default function ChatHeader({ isSidebarOpen, onMenuClick }) {
  return (
    <header className={styles.header}>
      <div className={styles.leftGroup}>
        <button
          className={styles.menuButton}
          type='button'
          aria-label='Toggle sidebar'
          aria-expanded={isSidebarOpen}
          onClick={onMenuClick}
        >
          <Menu size={20} />
        </button>
        <div className={styles.left}>
          <span>ChatGPT</span>
          <ChevronDown size={16} />
        </div>
      </div>
      <div className={styles.right}>
        <div className={styles.avatar} role='img' aria-label='Profile'>
          <UserRound size={16} />
        </div>
      </div>
    </header>
  );
}
