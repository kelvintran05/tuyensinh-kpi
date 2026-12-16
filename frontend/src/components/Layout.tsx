import { Outlet, useNavigate } from 'react-router-dom';
import { GraduationCap, LogOut } from 'lucide-react';
import { Avatar, Button, Layout as AntLayout } from 'antd';
import { useAuth } from '../contexts/AuthContext';
import { initials, roleLabel } from '../lib/format';

const { Header, Content } = AntLayout;

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <AntLayout className="app-shell">
      <div className="app-backdrop" aria-hidden="true">
        <span className="app-orb app-orb-1" />
        <span className="app-orb app-orb-2" />
        <span className="app-orb app-orb-3" />
      </div>
      <Header className="app-header">
        <div className="app-brand">
          <Avatar
            shape="square"
            size={42}
            className="app-logo"
            icon={<GraduationCap size={22} />}
          />
          <div className="app-brand-text">
            <strong className="app-brand-name">VIỆT GIAO</strong>
            <span className="app-brand-sub">Theo dõi tuyển sinh</span>
          </div>
        </div>
        <div className="app-user">
          <div className="app-user-info">
            <span className="app-user-name">{user?.fullName}</span>
            <span className="app-user-role">{roleLabel(user?.role)}</span>
          </div>
          <Avatar className="app-user-avatar">{user ? initials(user.fullName) : '?'}</Avatar>
          <Button
            aria-label="Đăng xuất"
            title="Đăng xuất"
            type="text"
            danger
            className="app-logout"
            icon={<LogOut size={17} />}
            onClick={handleLogout}
          />
        </div>
      </Header>
      <Content className="app-content">
        <Outlet />
      </Content>
    </AntLayout>
  );
}
