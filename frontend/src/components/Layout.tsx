import { Outlet, useNavigate } from 'react-router-dom';
import { GraduationCap, LogOut } from 'lucide-react';
import { Avatar, Button, Layout as AntLayout, Typography } from 'antd';
import { useAuth } from '../contexts/AuthContext';
import { initials, roleLabel } from '../lib/format';

const { Header, Content } = AntLayout;
const { Text } = Typography;

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <AntLayout style={{ minHeight: '100vh', background: '#f5f7f8' }}>
      <Header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 68,
          paddingInline: 'max(24px, calc((100vw - 1392px) / 2))',
          background: '#fff',
          borderBottom: '1px solid #e8ecef',
          lineHeight: 'normal',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <Avatar shape="square" size={40} style={{ backgroundColor: '#137a62' }} icon={<GraduationCap size={21} />} />
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
            <Text strong style={{ color: '#1f2937', lineHeight: '20px', letterSpacing: 0.6 }}>VIỆT GIAO</Text>
            <Text type="secondary" style={{ display: 'block', fontSize: 12, lineHeight: '16px' }}>Theo dõi tuyển sinh</Text>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, textAlign: 'right' }}>
            <Text strong style={{ color: '#1f2937', lineHeight: '20px' }}>{user?.fullName}</Text>
            <Text type="secondary" style={{ display: 'block', fontSize: 12, lineHeight: '16px' }}>{roleLabel(user?.role)}</Text>
          </div>
          <Avatar style={{ backgroundColor: '#d9f0e9', color: '#137a62', fontWeight: 700 }}>
            {user ? initials(user.fullName) : '?'}
          </Avatar>
          <Button aria-label="Đăng xuất" title="Đăng xuất" type="text" danger icon={<LogOut size={17} />} onClick={handleLogout} />
        </div>
      </Header>
      <Content style={{ width: '100%', maxWidth: 1440, margin: '0 auto', padding: '28px 24px' }}>
        <Outlet />
      </Content>
    </AntLayout>
  );
}
