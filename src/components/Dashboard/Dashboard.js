import React, { useEffect, useState } from 'react';
import {
  Box, Grid, GridItem, Flex, HStack, VStack, Text, Icon, Button,
  Table, Thead, Tbody, Tr, Th, Td, Badge,
} from '@chakra-ui/react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';
import {
  MdPeople, MdLocalShipping, MdPayment, MdDirectionsCar,
  MdPerson, MdWaterDrop, MdArrowForward, MdWarning,
} from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import { StatCard, Card, StatusBadge, SectionTitle } from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';

const PIE_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444'];

export default function Dashboard() {
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate  = useNavigate();
  const { fmt, settings } = useSettings();

  useEffect(() => { loadStats(); }, []);

  const loadStats = async () => {
    setLoading(true);
    try {
      const data = await window.api.getDashboardStats();
      setStats(data);
    } catch(e) {
      console.error('Dashboard stats error:', e);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <Box>
        <Box bg="gray.100" borderRadius="20px" h="120px" mb={6} />
        <Grid templateColumns="repeat(3,1fr)" gap={4} mb={6}>
          {[...Array(6)].map((_,i) => <Box key={i} bg="gray.100" borderRadius="16px" h="100px" />)}
        </Grid>
      </Box>
    );
  }

  // Format chart data — map delivery_date to shorter label
  const chartData = (stats?.deliveryChart || []).map(r => ({
    date:      (r.delivery_date || '').slice(5),   // "MM-DD"
    deliveries: r.count || 0,
    revenue:    Math.round((r.revenue || 0) / 1000),
  }));

  const serviceData = (stats?.deliveryByService || []).map(r => ({
    name:  r.service_type || 'Other',
    value: r.count || 0,
    total: r.total || 0,
  }));

  return (
    <Box>
      {/* Welcome banner */}
      <Box
        bg="linear-gradient(135deg, #1D4ED8, #3B82F6)"
        borderRadius="20px" p={6} mb={6}
        position="relative" overflow="hidden"
      >
        <Box position="absolute" top="-20px" right="-20px" w="140px" h="140px" borderRadius="full" bg="rgba(255,255,255,0.07)" />
        <Box position="absolute" bottom="-30px" right="100px" w="100px" h="100px" borderRadius="full" bg="rgba(255,255,255,0.05)" />
        <Flex justify="space-between" align="center">
          <Box>
            <Text color="blue.200" fontSize="xs" fontWeight="600" textTransform="uppercase" letterSpacing="wide">
              Welcome to
            </Text>
            <Text color="white" fontSize="2xl" fontWeight="800" mt={0.5}>
              {settings.company_name || 'Kortahun United'}
            </Text>
            <Text color="blue.200" fontSize="sm" mt={1}>
              Water Delivery &amp; Sewage Logistics Management
            </Text>
          </Box>
          <HStack spacing={3}>
            <Button
              size="sm" bg="rgba(255,255,255,0.15)" color="white"
              _hover={{ bg: 'rgba(255,255,255,0.25)' }}
              onClick={() => navigate('/deliveries/new')}
            >
              New Delivery
            </Button>
            <Button
              size="sm" bg="white" color="blue.700" fontWeight="700"
              _hover={{ bg: 'blue.50' }}
              onClick={() => navigate('/customers')}
            >
              + Customer
            </Button>
          </HStack>
        </Flex>
      </Box>

      {/* Stats grid */}
      <Grid templateColumns="repeat(6,1fr)" gap={4} mb={6}>
        <GridItem colSpan={{ base: 6, md: 2 }}>
          <StatCard label="Total Customers"      value={(stats?.totalCustomers || 0).toLocaleString()}     icon={MdPeople}        color="blue"   sub="Active accounts" />
        </GridItem>
        <GridItem colSpan={{ base: 6, md: 2 }}>
          <StatCard label="Deliveries Today"     value={(stats?.deliveriesToday || 0).toLocaleString()}    icon={MdLocalShipping} color="green"  sub="Completed today" />
        </GridItem>
        <GridItem colSpan={{ base: 6, md: 2 }}>
          <StatCard label="Cash Collected Today" value={fmt(stats?.cashCollectedToday || 0)}               icon={MdPayment}       color="purple" sub="Total received" />
        </GridItem>
        <GridItem colSpan={{ base: 6, md: 2 }}>
          <StatCard label="Outstanding Payments" value={fmt(stats?.outstandingPayments || 0)}              icon={MdWarning}       color="orange" sub="Unpaid balances" />
        </GridItem>
        <GridItem colSpan={{ base: 6, md: 2 }}>
          <StatCard label="Active Vehicles"      value={(stats?.activeVehicles || 0).toLocaleString()}     icon={MdDirectionsCar} color="teal"   sub="Fleet available" />
        </GridItem>
        <GridItem colSpan={{ base: 6, md: 2 }}>
          <StatCard label="Active Drivers"       value={(stats?.activeDrivers || 0).toLocaleString()}      icon={MdPerson}        color="green"  sub="On duty" />
        </GridItem>
      </Grid>

      {/* Charts */}
      <Grid templateColumns={{ base: '1fr', lg: '2fr 1fr' }} gap={5} mb={6}>
        {/* Bar chart - 7-day activity */}
        <Card>
          <SectionTitle>7-Day Delivery Activity</SectionTitle>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} barSize={22} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis yAxisId="left"  tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, fontSize: 12, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  formatter={(v, name) => name === 'revenue' ? [`${v}K ${settings.currency || 'SLE'}`, 'Revenue'] : [v, 'Deliveries']}
                />
                <Bar yAxisId="left"  dataKey="deliveries" fill="#3B82F6" radius={[6,6,0,0]} name="deliveries" />
                <Bar yAxisId="right" dataKey="revenue"    fill="#10B981" radius={[6,6,0,0]} name="revenue" opacity={0.8} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Flex h="220px" align="center" justify="center">
              <Text color="gray.400" fontSize="sm">No delivery data yet. Create your first delivery.</Text>
            </Flex>
          )}
        </Card>

        {/* Pie chart - service breakdown */}
        <Card>
          <SectionTitle>Service Breakdown</SectionTitle>
          {serviceData.length > 0 ? (
            <Box>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie
                    data={serviceData} cx="50%" cy="50%"
                    innerRadius={55} outerRadius={80}
                    paddingAngle={4} dataKey="value"
                  >
                    {serviceData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ borderRadius: 10, fontSize: 12 }}
                    formatter={(v, name, props) => [v + ' deliveries', props.payload.name]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <VStack spacing={2} mt={2}>
                {serviceData.map((s, i) => (
                  <HStack key={s.name} justify="space-between" w="full">
                    <HStack>
                      <Box w={2.5} h={2.5} borderRadius="full" bg={PIE_COLORS[i % PIE_COLORS.length]} />
                      <Text fontSize="xs" color="gray.600">{s.name}</Text>
                    </HStack>
                    <Text fontSize="xs" fontWeight="600" color="gray.700">{s.value} trips</Text>
                  </HStack>
                ))}
              </VStack>
            </Box>
          ) : (
            <Flex h="220px" align="center" justify="center">
              <Text color="gray.400" fontSize="sm">No data yet</Text>
            </Flex>
          )}
        </Card>
      </Grid>

      {/* Recent activity tables */}
      <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={5}>
        {/* Recent Deliveries */}
        <Card p={0}>
          <Flex justify="space-between" align="center" p={5} pb={3}>
            <Text fontWeight="700" fontSize="sm" color="gray.700">Recent Deliveries</Text>
            <Button
              size="xs" variant="ghost" colorScheme="blue"
              rightIcon={<Icon as={MdArrowForward} />}
              onClick={() => navigate('/deliveries')}
            >
              View all
            </Button>
          </Flex>
          <Box overflowX="auto">
            <Table size="sm">
              <Thead>
                <Tr>
                  <Th>Delivery No.</Th>
                  <Th>Customer</Th>
                  <Th>Service</Th>
                  <Th>Amount</Th>
                  <Th>Status</Th>
                </Tr>
              </Thead>
              <Tbody>
                {!(stats?.recentDeliveries?.length) ? (
                  <Tr>
                    <Td colSpan={5} textAlign="center" py={6} color="gray.400" fontSize="sm">
                      No deliveries yet
                    </Td>
                  </Tr>
                ) : (stats.recentDeliveries).map(d => (
                  <Tr
                    key={d.id} _hover={{ bg: 'blue.50' }} cursor="pointer"
                    onClick={() => navigate(`/deliveries/${d.id}`)}
                  >
                    <Td fontWeight="600" fontSize="xs" color="blue.600">{d.delivery_number}</Td>
                    <Td fontSize="xs" maxW="120px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">
                      {d.full_name}
                    </Td>
                    <Td fontSize="xs">
                      {d.service_type === 'Water Supply' ? '💧' : '🔵'} {(d.service_type || '').split(' ')[0]}
                    </Td>
                    <Td fontSize="xs" fontWeight="500">{fmt(d.total_amount)}</Td>
                    <Td><StatusBadge status={d.payment_status} /></Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        </Card>

        {/* Recent Payments */}
        <Card p={0}>
          <Flex justify="space-between" align="center" p={5} pb={3}>
            <Text fontWeight="700" fontSize="sm" color="gray.700">Recent Payments</Text>
            <Button
              size="xs" variant="ghost" colorScheme="blue"
              rightIcon={<Icon as={MdArrowForward} />}
              onClick={() => navigate('/payments')}
            >
              View all
            </Button>
          </Flex>
          <Box overflowX="auto">
            <Table size="sm">
              <Thead>
                <Tr>
                  <Th>Ref</Th>
                  <Th>Customer</Th>
                  <Th>Method</Th>
                  <Th>Amount</Th>
                  <Th>Date</Th>
                </Tr>
              </Thead>
              <Tbody>
                {!(stats?.recentPayments?.length) ? (
                  <Tr>
                    <Td colSpan={5} textAlign="center" py={6} color="gray.400" fontSize="sm">
                      No payments yet
                    </Td>
                  </Tr>
                ) : (stats.recentPayments).map(p => (
                  <Tr key={p.id} _hover={{ bg: 'green.50' }}>
                    <Td fontWeight="600" fontSize="xs" color="green.600">{p.payment_ref}</Td>
                    <Td fontSize="xs" maxW="120px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">
                      {p.full_name}
                    </Td>
                    <Td>
                      <Badge
                        fontSize="10px"
                        colorScheme={
                          p.payment_method === 'Cash'          ? 'green'  :
                          p.payment_method === 'Mobile Money'  ? 'orange' : 'blue'
                        }
                      >
                        {p.payment_method}
                      </Badge>
                    </Td>
                    <Td fontSize="xs" fontWeight="600" color="green.600">{fmt(p.amount_paid)}</Td>
                    <Td fontSize="xs" color="gray.500">{p.payment_date}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        </Card>
      </Grid>
    </Box>
  );
}
