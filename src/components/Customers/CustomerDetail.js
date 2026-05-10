import React, { useEffect, useState } from 'react';
import {
  Box, Flex, HStack, VStack, Text, Icon, Button, Badge, Grid, GridItem,
  Table, Thead, Tbody, Tr, Th, Td, Divider, Tabs, TabList, Tab, TabPanels, TabPanel,
} from '@chakra-ui/react';
import {
  MdArrowBack, MdEdit, MdPeople, MdPhone, MdLocationOn, MdLocalShipping,
  MdPayment, MdCalendarToday, MdFolder,
} from 'react-icons/md';
import { useNavigate, useParams } from 'react-router-dom';
import { StatusBadge, Card, LoadingState } from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';

export default function CustomerDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { fmt } = useSettings();

  useEffect(() => {
    window.api.getCustomerById(Number(id)).then(d => { setData(d); setLoading(false); });
  }, [id]);

  if (loading) return <LoadingState />;
  if (!data) return <Box p={8}><Text>Customer not found.</Text></Box>;

  const totalDeliveries = data.deliveries?.length || 0;
  const totalPaid = data.payments?.reduce((s, p) => s + p.amount_paid, 0) || 0;
  const totalRevenue = data.deliveries?.reduce((s, d) => s + d.total_amount, 0) || 0;

  return (
    <Box>
      {/* Back + header */}
      <HStack mb={5}>
        <Button variant="ghost" size="sm" leftIcon={<Icon as={MdArrowBack} />} onClick={() => navigate('/customers')}>Back</Button>
      </HStack>

      <Grid templateColumns={{ base: '1fr', lg: '320px 1fr' }} gap={5}>
        {/* Left panel – customer info */}
        <VStack spacing={4} align="stretch">
          <Card>
            <VStack spacing={3} align="center" mb={4}>
              <Flex
                w={16} h={16} borderRadius="20px"
                bg="blue.100" align="center" justify="center"
              >
                <Icon as={MdPeople} color="blue.600" boxSize={8} />
              </Flex>
              <Box textAlign="center">
                <Text fontWeight="800" fontSize="lg" color="gray.800">{data.full_name}</Text>
                <Text fontFamily="mono" fontSize="sm" color="blue.600" fontWeight="600">{data.account_number}</Text>
              </Box>
              <StatusBadge status={data.status} />
            </VStack>

            <Divider />

            <VStack spacing={3} mt={4} align="stretch">
              <InfoRow icon={MdPhone} label="Phone" value={data.phone || '—'} />
              <InfoRow icon={MdLocationOn} label="Address" value={data.address || '—'} />
              <InfoRow icon={MdLocationOn} label="Area" value={data.area || '—'} />
              <InfoRow icon={MdCalendarToday} label="Joined" value={data.created_at?.split('T')[0] || '—'} />
            </VStack>

            <Divider my={4} />

            <Grid templateColumns="1fr 1fr" gap={3}>
              <Box bg="blue.50" borderRadius="10px" p={3} textAlign="center">
                <Text fontSize="xs" color="blue.600" fontWeight="600">Type</Text>
                <Text fontSize="sm" fontWeight="700" color="blue.800" mt={0.5}>{data.customer_type}</Text>
              </Box>
              <Box bg="purple.50" borderRadius="10px" p={3} textAlign="center">
                <Text fontSize="xs" color="purple.600" fontWeight="600">Service</Text>
                <Text fontSize="sm" fontWeight="700" color="purple.800" mt={0.5}>{data.service_type}</Text>
              </Box>
              <Box bg={data.outstanding_balance > 0 ? 'red.50' : 'green.50'} borderRadius="10px" p={3} textAlign="center" gridColumn="span 2">
                <Text fontSize="xs" color={data.outstanding_balance > 0 ? 'red.600' : 'green.600'} fontWeight="600">Outstanding Balance</Text>
                <Text fontSize="xl" fontWeight="800" color={data.outstanding_balance > 0 ? 'red.600' : 'green.600'} mt={0.5}>
                  {fmt(data.outstanding_balance)}
                </Text>
              </Box>
            </Grid>

            {data.notes && (
              <Box mt={3} p={3} bg="gray.50" borderRadius="10px">
                <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>Notes</Text>
                <Text fontSize="sm" color="gray.600">{data.notes}</Text>
              </Box>
            )}

            <Button mt={4} size="sm" w="full" leftIcon={<Icon as={MdEdit} />} colorScheme="blue" variant="outline" onClick={() => navigate('/customers')}>
              Edit Customer
            </Button>
          </Card>

          {/* Summary cards */}
          <Grid templateColumns="1fr 1fr 1fr" gap={3}>
            <MiniStat label="Deliveries" value={totalDeliveries} color="blue" />
            <MiniStat label="Revenue" value={fmt(totalRevenue).replace('SLE ', '')} color="green" small />
            <MiniStat label="Paid" value={fmt(totalPaid).replace('SLE ', '')} color="purple" small />
          </Grid>
        </VStack>

        {/* Right panel – tabs */}
        <Card p={0}>
          <Tabs colorScheme="blue" px={5} pt={4}>
            <TabList borderColor="gray.100">
              <Tab fontSize="sm" fontWeight="600">Deliveries ({data.deliveries?.length || 0})</Tab>
              <Tab fontSize="sm" fontWeight="600">Payments ({data.payments?.length || 0})</Tab>
            </TabList>
            <TabPanels>
              {/* Deliveries */}
              <TabPanel p={0} pt={2}>
                <Box overflowX="auto">
                  <Table size="sm">
                    <Thead>
                      <Tr>
                        <Th>Delivery No.</Th>
                        <Th>Date</Th>
                        <Th>Service</Th>
                        <Th>Vehicle</Th>
                        <Th>Driver</Th>
                        <Th>Total</Th>
                        <Th>Paid</Th>
                        <Th>Outstanding</Th>
                        <Th>Status</Th>
                        <Th></Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {(data.deliveries || []).length === 0 ? (
                        <Tr><Td colSpan={10} textAlign="center" py={8} color="gray.400" fontSize="sm">No deliveries yet</Td></Tr>
                      ) : data.deliveries.map(d => (
                        <Tr key={d.id} _hover={{ bg: 'blue.50' }} cursor="pointer" onClick={() => navigate(`/deliveries/${d.id}`)}>
                          <Td fontWeight="600" fontSize="xs" color="blue.600">{d.delivery_number}</Td>
                          <Td fontSize="xs">{d.delivery_date}</Td>
                          <Td fontSize="xs">{d.service_type}</Td>
                          <Td fontSize="xs">{d.vehicle_number || '—'}</Td>
                          <Td fontSize="xs">{d.driver_name || '—'}</Td>
                          <Td fontSize="xs" fontWeight="500">{fmt(d.total_amount)}</Td>
                          <Td fontSize="xs" color="green.600" fontWeight="500">{fmt(d.cash_received)}</Td>
                          <Td fontSize="xs" color={d.outstanding_balance > 0 ? 'red.500' : 'gray.400'} fontWeight="500">{fmt(d.outstanding_balance)}</Td>
                          <Td><StatusBadge status={d.payment_status} /></Td>
                          <Td>
                            <Button size="xs" variant="ghost" colorScheme="blue" onClick={e => { e.stopPropagation(); navigate(`/deliveries/${d.id}`); }}>View</Button>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </TabPanel>

              {/* Payments */}
              <TabPanel p={0} pt={2}>
                <Box overflowX="auto">
                  <Table size="sm">
                    <Thead>
                      <Tr>
                        <Th>Ref</Th>
                        <Th>Delivery</Th>
                        <Th>Method</Th>
                        <Th>Amount</Th>
                        <Th>Received By</Th>
                        <Th>Date</Th>
                        <Th>Notes</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {(data.payments || []).length === 0 ? (
                        <Tr><Td colSpan={7} textAlign="center" py={8} color="gray.400" fontSize="sm">No payments yet</Td></Tr>
                      ) : data.payments.map(p => (
                        <Tr key={p.id} _hover={{ bg: 'green.50' }}>
                          <Td fontWeight="600" fontSize="xs" color="green.600">{p.payment_ref}</Td>
                          <Td fontSize="xs" color="blue.500">{p.delivery_id ? `DN-${String(p.delivery_id).padStart(4,'0')}` : '—'}</Td>
                          <Td>
                            <Badge fontSize="10px" colorScheme={p.payment_method === 'Cash' ? 'green' : p.payment_method === 'Mobile Money' ? 'orange' : 'blue'}>
                              {p.payment_method}
                            </Badge>
                          </Td>
                          <Td fontSize="xs" fontWeight="700" color="green.600">{fmt(p.amount_paid)}</Td>
                          <Td fontSize="xs">{p.received_by || '—'}</Td>
                          <Td fontSize="xs">{p.payment_date}</Td>
                          <Td fontSize="xs" color="gray.500">{p.notes || '—'}</Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Card>
      </Grid>
    </Box>
  );
}

function InfoRow({ icon, label, value }) {
  return (
    <HStack spacing={3}>
      <Icon as={icon} color="gray.400" boxSize={4} flexShrink={0} />
      <Box>
        <Text fontSize="10px" color="gray.400" fontWeight="600" textTransform="uppercase">{label}</Text>
        <Text fontSize="sm" color="gray.700" fontWeight="500">{value}</Text>
      </Box>
    </HStack>
  );
}

function MiniStat({ label, value, color, small }) {
  return (
    <Box bg={`${color}.50`} borderRadius="10px" p={3} textAlign="center">
      <Text fontSize="10px" color={`${color}.600`} fontWeight="600">{label}</Text>
      <Text fontSize={small ? 'xs' : 'lg'} fontWeight="800" color={`${color}.700`} mt={0.5} noOfLines={1}>{value}</Text>
    </Box>
  );
}
