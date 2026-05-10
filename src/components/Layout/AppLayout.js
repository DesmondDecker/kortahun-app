import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Box, Flex, VStack, HStack, Text, Icon, IconButton, Avatar,
  Menu, MenuButton, MenuList, MenuItem, MenuDivider,
  Badge, Tooltip, Divider, useColorModeValue,
} from '@chakra-ui/react';
import {
  MdDashboard, MdPeople, MdLocalShipping, MdDirectionsCar,
  MdPerson, MdReceipt, MdBarChart, MdSettings, MdLogout,
  MdWaterDrop, MdChevronLeft, MdChevronRight, MdBuild, MdPayment,
  MdExpandMore,
} from 'react-icons/md';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';

const NAV_ITEMS = [
  { to: '/dashboard',  icon: MdDashboard,       label: 'Dashboard' },
  { to: '/customers',  icon: MdPeople,           label: 'Customers' },
  { to: '/deliveries', icon: MdLocalShipping,    label: 'Deliveries' },
  { to: '/vehicles',   icon: MdDirectionsCar,    label: 'Vehicles' },
  { to: '/drivers',    icon: MdPerson,           label: 'Drivers' },
  { to: '/payments',   icon: MdPayment,          label: 'Payments' },
  { to: '/reports',    icon: MdBarChart,         label: 'Reports' },
  { to: '/settings',   icon: MdSettings,         label: 'Settings' },
];

const ROLE_COLORS = { admin: 'red', manager: 'orange', operator: 'blue' };

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();

  const sidebarW = collapsed ? '72px' : '240px';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Flex h="100vh" overflow="hidden">
      {/* Sidebar */}
      <Box
        w={sidebarW}
        minW={sidebarW}
        bg="linear-gradient(180deg, #1E3A8A 0%, #1D4ED8 50%, #2563EB 100%)"
        display="flex"
        flexDirection="column"
        transition="width 0.2s ease"
        overflow="hidden"
        position="relative"
        boxShadow="4px 0 20px rgba(29,78,216,0.3)"
        zIndex={10}
      >
        {/* Logo area */}
        <Box px={collapsed ? 2 : 5} py={5} borderBottom="1px solid rgba(255,255,255,0.12)">
          <HStack spacing={3} justify={collapsed ? 'center' : 'flex-start'}>
            <Flex
              w={9} h={9} borderRadius="10px"
              bg="rgba(255,255,255,0.2)"
              align="center" justify="center"
              flexShrink={0}
            >
              <Icon as={MdWaterDrop} color="white" boxSize={5} />
            </Flex>
            {!collapsed && (
              <Box>
                <Text color="white" fontWeight="800" fontSize="sm" lineHeight="1.2" noOfLines={1}>
                  {settings.company_name || 'Kortahun United'}
                </Text>
                <Text color="blue.200" fontSize="10px" fontWeight="500">Water Logistics</Text>
              </Box>
            )}
          </HStack>
        </Box>

        {/* Nav */}
        <VStack spacing={1} flex={1} overflowY="auto" px={collapsed ? 1 : 3} py={4} align="stretch">
          {NAV_ITEMS.map(({ to, icon, label }) => {
            const active = location.pathname.startsWith(to);
            return (
              <Tooltip key={to} label={collapsed ? label : ''} placement="right" hasArrow>
                <Box
                  as={NavLink} to={to}
                  display="flex" alignItems="center"
                  px={collapsed ? 2.5 : 3.5} py={2.5}
                  borderRadius="10px"
                  justifyContent={collapsed ? 'center' : 'flex-start'}
                  bg={active ? 'rgba(255,255,255,0.18)' : 'transparent'}
                  _hover={{ bg: 'rgba(255,255,255,0.12)', textDecoration: 'none' }}
                  transition="all 0.15s"
                  boxShadow={active ? 'inset 0 0 0 1px rgba(255,255,255,0.25)' : 'none'}
                >
                  <Icon
                    as={icon} boxSize={5} flexShrink={0}
                    color={active ? 'white' : 'blue.200'}
                  />
                  {!collapsed && (
                    <Text
                      ml={3} fontSize="sm" fontWeight={active ? '600' : '500'}
                      color={active ? 'white' : 'blue.200'}
                      whiteSpace="nowrap"
                    >
                      {label}
                    </Text>
                  )}
                </Box>
              </Tooltip>
            );
          })}
        </VStack>

        {/* User at bottom */}
        <Box
          px={collapsed ? 1 : 3} py={4}
          borderTop="1px solid rgba(255,255,255,0.12)"
        >
          <Menu>
            <MenuButton as={Box} cursor="pointer" w="full">
              <HStack spacing={2.5} px={collapsed ? 1 : 2} py={2} borderRadius="10px" _hover={{ bg: 'rgba(255,255,255,0.1)' }} justify={collapsed ? 'center' : 'flex-start'}>
                <Avatar size="xs" name={user?.name} bg="blue.300" color="white" />
                {!collapsed && (
                  <Box flex={1} overflow="hidden">
                    <Text color="white" fontSize="xs" fontWeight="600" noOfLines={1}>{user?.name}</Text>
                    <Badge colorScheme={ROLE_COLORS[user?.role] || 'blue'} fontSize="9px" variant="solid">{user?.role}</Badge>
                  </Box>
                )}
                {!collapsed && <Icon as={MdExpandMore} color="blue.200" />}
              </HStack>
            </MenuButton>
            <MenuList>
              <MenuItem icon={<Icon as={MdSettings} />} onClick={() => navigate('/settings')}>Settings</MenuItem>
              <MenuDivider />
              <MenuItem icon={<Icon as={MdLogout} />} onClick={handleLogout} color="red.500">Logout</MenuItem>
            </MenuList>
          </Menu>
        </Box>

        {/* Collapse toggle */}
        <IconButton
          icon={<Icon as={collapsed ? MdChevronRight : MdChevronLeft} />}
          size="xs"
          position="absolute"
          right="-12px"
          top="50%"
          transform="translateY(-50%)"
          bg="white"
          border="2px solid"
          borderColor="blue.100"
          color="blue.600"
          borderRadius="full"
          onClick={() => setCollapsed(!collapsed)}
          _hover={{ bg: 'blue.50' }}
          zIndex={20}
        />
      </Box>

      {/* Main content */}
      <Flex flex={1} flexDirection="column" overflow="hidden" bg="#F0F4FF">
        {/* Topbar */}
        <Flex
          h="64px" px={6} align="center" justify="space-between"
          bg="white"
          borderBottom="1px solid" borderColor="gray.100"
          boxShadow="0 1px 3px rgba(0,0,0,0.05)"
          flexShrink={0}
        >
          <Box>
            <Text fontWeight="700" fontSize="lg" color="gray.800">
              {NAV_ITEMS.find(n => location.pathname.startsWith(n.to))?.label || 'Dashboard'}
            </Text>
            <Text fontSize="xs" color="gray.400">
              {new Date().toLocaleDateString('en-SL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </Text>
          </Box>
          <HStack spacing={3}>
            <HStack spacing={2} px={3} py={1.5} bg="blue.50" borderRadius="8px">
              <Icon as={MdWaterDrop} color="blue.500" boxSize={4} />
              <Text fontSize="xs" fontWeight="600" color="blue.700">Water Logistics System</Text>
            </HStack>
            <Avatar size="sm" name={user?.name} bg="blue.500" color="white" cursor="pointer" onClick={() => navigate('/settings')} />
          </HStack>
        </Flex>

        {/* Page content */}
        <Box flex={1} overflow="auto" p={6}>
          <Outlet />
        </Box>
      </Flex>
    </Flex>
  );
}
