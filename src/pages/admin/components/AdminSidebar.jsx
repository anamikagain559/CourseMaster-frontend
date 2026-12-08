import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
    LayoutDashboard,
    BookOpen,
    PlusCircle,
    Users,
    ClipboardList,
    BarChart3,
    Video,
    Menu,
    X,
} from "lucide-react";

function SidebarItem({ to, label, icon, end = true, onClick, showLabel = true }) {
    const linkClass = ({ isActive }) => {
        const baseClasses = "flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200";
        if (isActive) {
            return `${baseClasses} bg-primary text-primary-content font-semibold shadow-md`;
        }
        return `${baseClasses} text-base-content font-medium hover:bg-primary/20 hover:text-primary`;
    };

    return (
        <NavLink
            to={to}
            end={end}
            onClick={onClick}
            className={linkClass}
        >
            {icon}
            {showLabel && <span className="text-sm sm:text-base">{label}</span>}
        </NavLink>
    );
}

export default function AdminSidebar() {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const menuItems = [
        { to: "/admin", label: "Overview", icon: <LayoutDashboard className="w-5 h-5 shrink-0" />, end: true },
        { to: "/admin/courses", label: "Manage Courses", icon: <BookOpen className="w-5 h-5 shrink-0" />, end: true },
        { to: "/admin/courses/create", label: "Add Course", icon: <PlusCircle className="w-5 h-5 shrink-0" />, end: true },
        { to: "/admin/video-classes", label: "Video Classes", icon: <Video className="w-5 h-5 shrink-0" />, end: true },
        { to: "/admin/enrollments", label: "Enrollments", icon: <Users className="w-5 h-5 shrink-0" />, end: true },
        { to: "/admin/assignments", label: "Assignments", icon: <ClipboardList className="w-5 h-5 shrink-0" />, end: true },
        { to: "/admin/analytics", label: "Analytics", icon: <BarChart3 className="w-5 h-5 shrink-0" />, end: true },
        { to: "/admin/users", label: "Manage Users", icon: <Users className="w-5 h-5 shrink-0" />, end: true },
    ];

    return (
        <>
            {/* Mobile menu button */}
            <div className="lg:hidden fixed top-16 left-0 right-0 z-40 bg-base-200 border-b-2 border-base-300 p-2 shadow-md">
                <button
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                    className="btn btn-sm btn-ghost text-base-content"
                >
                    {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    <span className="ml-2 font-semibold">Admin Menu</span>
                </button>
            </div>

            {/* Mobile drawer */}
            {mobileMenuOpen && (
                <div
                    className="lg:hidden fixed inset-0 z-50 bg-black/50"
                    onClick={() => setMobileMenuOpen(false)}
                >
                    <aside
                        className="bg-base-200 border-r-2 border-base-300 w-64 h-full p-4 space-y-2 overflow-y-auto shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="font-bold text-lg text-base-content">Admin Menu</h2>
                            <button
                                onClick={() => setMobileMenuOpen(false)}
                                className="btn btn-sm btn-ghost"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        {menuItems.map((item) => (
                            <SidebarItem
                                key={item.to}
                                to={item.to}
                                label={item.label}
                                icon={item.icon}
                                end={item.end}
                                onClick={() => setMobileMenuOpen(false)}
                                showLabel={true}
                            />
                        ))}
                    </aside>
                </div>
            )}

            {/* Desktop sidebar */}
            <aside className="hidden lg:block bg-base-200 border-r-2 border-base-300 min-h-screen w-64 p-4 space-y-2 transition-all duration-200 shadow-lg">
                {menuItems.map((item) => (
                    <SidebarItem
                        key={item.to}
                        to={item.to}
                        label={item.label}
                        icon={item.icon}
                        end={item.end}
                    />
                ))}
            </aside>
        </>
    );
}
