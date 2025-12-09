import React from 'react'
import { useLocation, Outlet } from 'react-router-dom'
import { Navbar } from './Navbar'

interface MainLayoutProps {
  children?: React.ReactNode
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const location = useLocation()
  const isAdminPage = location.pathname.startsWith('/admin')

  if (isAdminPage) {
    return <div className="min-h-screen">{children || <Outlet />}</div>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <Navbar />

      <main className="pt-[70px] pb-4 md:pb-4">
        <div className="pb-[70px] md:pb-0">
          {children || <Outlet />}
        </div>
      </main>
    </div>
  )
}

export default MainLayout
