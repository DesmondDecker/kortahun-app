import React, { useState } from 'react';
import {
  Box, Flex, HStack, VStack, Grid, GridItem, Text, Icon, Button, Badge, Divider,
  Table, Thead, Tbody, Tr, Th, Td, Tabs, TabList, Tab, TabPanels, TabPanel,
  useToast,
} from '@chakra-ui/react';
import {
  MdBarChart, MdCalendarToday, MdDirectionsCar, MdWarning,
  MdFileDownload, MdRefresh, MdPerson,
} from 'react-icons/md';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { PageHeader, Card, StatCard, LoadingState, EmptyState, SectionTitle } from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';

export default function ReportsPage() {
  const [activeTab, setActiveTab]   = useState(0);
  const [dailyDate, setDailyDate]   = useState(new Date().toISOString().split('T')[0]);
  const [dailyData, setDailyData]   = useState(null);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [vehicleData, setVehicleData]   = useState([]);
  const [vehicleLoading, setVehicleLoading] = useState(false);
  const [vehicleDateFrom, setVehicleDateFrom] = useState('');
  const [vehicleDateTo,   setVehicleDateTo]   = useState('');
  const [outstanding, setOutstanding]     = useState([]);
  const [outLoading,  setOutLoading]      = useState(false);
  const [auditLogs,   setAuditLogs]       = useState([]);
  const [auditLoading, setAuditLoading]   = useState(false);
  const [driverLog,   setDriverLog]       = useState([]);
  const [driverLoading, setDriverLoading] = useState(false);
  const [driverDateFrom, setDriverDateFrom] = useState('');
  const toast = useToast();
  const { fmt } = useSettings();

  const loadDaily = async () => {
    if (!window.api) return;
    setDailyLoading(true);
    const data = await window.api.getDailyReport(dailyDate);
    setDailyData(data);
    setDailyLoading(false);
  };

  const loadVehicle = async () => {
    if (!window.api) return;
    setVehicleLoading(true);
    const data = await window.api.getVehicleReport({ dateFrom: vehicleDateFrom, dateTo: vehicleDateTo });
    setVehicleData(data || []);
    setVehicleLoading(false);
  };

  const loadOutstanding = async () => {
    if (!window.api) return;
    setOutLoading(true);
    const data = await window.api.getOutstandingReport();
    setOutstanding(data || []);
    setOutLoading(false);
  };

  const loadAuditLogs = async () => {
    if (!window.api) return;
    setAuditLoading(true);
    const data = await window.api.getAuditLogs();
    setAuditLogs(data || []);
    setAuditLoading(false);
  };

  const loadDriverLog = async () => {
    if (!window.api) return;
    setDriverLoading(true);
    const data = await window.api.getDriverLog({ dateFrom: driverDateFrom });
    setDriverLog(data || []);
    setDriverLoading(false);
  };

  const getWeekRange = (dateStr) => {
    const d = new Date(dateStr);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
    const monday = new Date(d.setDate(diff));
    const sunday = new Date(new Date(monday).setDate(monday.getDate() + 6));
    return `Week: ${monday.toISOString().split('T')[0]} to ${sunday.toISOString().split('T')[0]}`;
  };

  const exportDailyCSV = () => {
    if (!dailyData?.deliveries?.length) { toast({ title: 'No data to export', status: 'warning', duration: 2000 }); return; }
    const headers = ['Delivery No.','Customer','Account','Vehicle','Driver','Service','Qty(L)','Total','Received','Outstanding','Status'];
    const rows = dailyData.deliveries.map(d => [d.delivery_number, d.full_name, d.account_number, d.vehicle_number||'', d.driver_name||'', d.service_type, d.quantity_litres, d.total_amount, d.cash_received, d.outstanding_balance, d.payment_status]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n');
    if (!window.api) return;
    window.api.exportReportCSV({ data: csv, filename: `daily-report-${dailyDate}.csv` }).then(() =>
      toast({ title: 'Daily report exported', status: 'success', duration: 2000 })
    );
  };

  const exportOutstandingCSV = () => {
    if (!outstanding.length) { toast({ title: 'No data to export', status: 'warning', duration: 2000 }); return; }
    const headers = ['Customer','Account','Phone','Area','Service Type','Total Outstanding','Deliveries'];
    const rows = outstanding.map(c => [c.full_name, c.account_number, c.phone||'', c.area||'', c.service_type, c.total_outstanding, c.delivery_count]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n');
    if (!window.api) return;
    window.api.exportReportCSV({ data: csv, filename: `outstanding-report-${Date.now()}.csv` }).then(() =>
      toast({ title: 'Outstanding report exported', status: 'success', duration: 2000 })
    );
  };

  const exportVehicleCSV = () => {
    if (!vehicleData.length) { toast({ title: 'No data', status: 'warning', duration: 2000 }); return; }
    const headers = ['Delivery No.','Date','Customer','Account','Driver','Service','Qty(L)','Total','Received','Outstanding','Status'];
    const rows = vehicleData.map(d => [d.delivery_number, d.delivery_date, d.full_name, d.account_number, d.driver_name||'', d.service_type, d.quantity_litres, d.total_amount, d.cash_received, d.outstanding_balance, d.payment_status]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n');
    if (!window.api) return;
    window.api.exportReportCSV({ data: csv, filename: `vehicle-report-${Date.now()}.csv` }).then(() =>
      toast({ title: 'Vehicle report exported', status: 'success', duration: 2000 })
    );
  };

  return (
    <Box>
      <PageHeader title="Reports" subtitle="View and export operational reports" />

      <Tabs colorScheme="blue" onChange={setActiveTab} index={activeTab}>
        <TabList mb={5} bg="white" borderRadius="12px" p={1} border="1px solid" borderColor="gray.100" boxShadow="sm">
          <Tab fontSize="sm" fontWeight="600" borderRadius="8px" _selected={{ bg: 'blue.600', color: 'white' }}>
            <Icon as={MdCalendarToday} mr={2} />Daily Report
          </Tab>
          <Tab fontSize="sm" fontWeight="600" borderRadius="8px" _selected={{ bg: 'blue.600', color: 'white' }}>
            <Icon as={MdDirectionsCar} mr={2} />Vehicle Report
          </Tab>
          <Tab fontSize="sm" fontWeight="600" borderRadius="8px" _selected={{ bg: 'blue.600', color: 'white' }}>
            <Icon as={MdWarning} mr={2} />Outstanding Payments
          </Tab>
          <Tab fontSize="sm" fontWeight="600" borderRadius="8px" _selected={{ bg: 'blue.600', color: 'white' }}>
            <Icon as={MdDirectionsCar} mr={2} />Driver Log
          </Tab>
          <Tab fontSize="sm" fontWeight="600" borderRadius="8px" _selected={{ bg: 'blue.600', color: 'white' }}>
            <Icon as={MdBarChart} mr={2} />Audit Logs
          </Tab>
        </TabList>

        <TabPanels>
          {/* ── Daily Report ─────────────────────────────────────────────── */}
          <TabPanel p={0}>
            <Card mb={4}>
              <Flex wrap="wrap" gap={3} align="flex-end">
                <Box>
                  <Text fontSize="xs" color="gray.500" mb={1}>Report Date</Text>
                  <input
                    type="date" value={dailyDate} onChange={e => setDailyDate(e.target.value)}
                    style={{ height:'36px', padding:'0 8px', borderRadius:'8px', border:'1px solid #E2E8F0', fontSize:'14px' }}
                  />
                </Box>
                <Button size="sm" colorScheme="blue" leftIcon={<Icon as={MdRefresh} />} onClick={loadDaily}>Generate Report</Button>
                {dailyData && <Button size="sm" variant="outline" leftIcon={<Icon as={MdFileDownload} />} onClick={exportDailyCSV}>Export CSV</Button>}
              </Flex>
            </Card>

            {dailyLoading ? <LoadingState /> : dailyData ? (
              <>
                <Grid templateColumns="repeat(4,1fr)" gap={4} mb={5}>
                  <StatCard label="Deliveries" value={dailyData.summary?.count || 0} icon={MdBarChart} color="blue" />
                  <StatCard label="Revenue" value={fmt(dailyData.summary?.revenue || 0)} icon={MdBarChart} color="green" />
                  <StatCard label="Collected" value={fmt(dailyData.summary?.collected || 0)} icon={MdBarChart} color="purple" />
                  <StatCard label="Outstanding" value={fmt(dailyData.summary?.outstanding || 0)} icon={MdWarning} color="orange" />
                </Grid>

                <Card p={0}>
                  <Box p={4} borderBottom="1px solid" borderColor="gray.100">
                    <Text fontWeight="700" fontSize="sm">Daily Deliveries — {dailyData.date}</Text>
                  </Box>
                  <Box overflowX="auto">
                    <Table size="sm">
                      <Thead>
                        <Tr>
                          <Th>Delivery No.</Th>
                          <Th>Customer</Th>
                          <Th>Account</Th>
                          <Th>Vehicle</Th>
                          <Th>Driver</Th>
                          <Th>Service</Th>
                          <Th>Qty (L)</Th>
                          <Th>Total</Th>
                          <Th>Received</Th>
                          <Th>Outstanding</Th>
                          <Th>Status</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {dailyData.deliveries?.length === 0 ? (
                          <Tr><Td colSpan={11} textAlign="center" py={8} color="gray.400">No deliveries on this date</Td></Tr>
                        ) : dailyData.deliveries?.map(d => (
                          <Tr key={d.id} _hover={{ bg: 'blue.50' }}>
                            <Td fontWeight="600" fontSize="xs" color="blue.600">{d.delivery_number}</Td>
                            <Td fontSize="xs" fontWeight="500">{d.full_name}</Td>
                            <Td fontSize="xs" fontFamily="mono" color="gray.500">{d.account_number}</Td>
                            <Td fontSize="xs">{d.vehicle_number || '—'}</Td>
                            <Td fontSize="xs">{d.driver_name || '—'}</Td>
                            <Td fontSize="xs">{d.service_type}</Td>
                            <Td fontSize="xs">{(d.quantity_litres||0).toLocaleString()}</Td>
                            <Td fontSize="xs" fontWeight="600">{fmt(d.total_amount)}</Td>
                            <Td fontSize="xs" color="green.600" fontWeight="600">{fmt(d.cash_received)}</Td>
                            <Td fontSize="xs" color={d.outstanding_balance > 0 ? 'red.500' : 'gray.400'} fontWeight="600">{fmt(d.outstanding_balance)}</Td>
                            <Td>
                              <Badge fontSize="9px" colorScheme={d.payment_status === 'Paid' ? 'green' : d.payment_status === 'Partial' ? 'orange' : 'red'}>{d.payment_status}</Badge>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                </Card>
              </>
            ) : (
              <EmptyState icon={MdCalendarToday} title="Select a date and generate report" message="Click 'Generate Report' to load daily data." />
            )}
          </TabPanel>

          {/* ── Vehicle Report ──────────────────────────────────────────── */}
          <TabPanel p={0}>
            <Card mb={4}>
              <Flex wrap="wrap" gap={3} align="flex-end">
                <Box>
                  <Text fontSize="xs" color="gray.500" mb={1}>From</Text>
                  <input type="date" value={vehicleDateFrom} onChange={e => setVehicleDateFrom(e.target.value)} style={{ height:'36px', padding:'0 8px', borderRadius:'8px', border:'1px solid #E2E8F0', fontSize:'14px' }} />
                </Box>
                <Box>
                  <Text fontSize="xs" color="gray.500" mb={1}>To</Text>
                  <input type="date" value={vehicleDateTo} onChange={e => setVehicleDateTo(e.target.value)} style={{ height:'36px', padding:'0 8px', borderRadius:'8px', border:'1px solid #E2E8F0', fontSize:'14px' }} />
                </Box>
                <Button size="sm" colorScheme="blue" leftIcon={<Icon as={MdRefresh} />} onClick={loadVehicle}>Generate</Button>
                {vehicleData.length > 0 && <Button size="sm" variant="outline" leftIcon={<Icon as={MdFileDownload} />} onClick={exportVehicleCSV}>Export CSV</Button>}
              </Flex>
            </Card>

            {vehicleLoading ? <LoadingState /> : vehicleData.length > 0 ? (
              <Card p={0}>
                <Box p={4} borderBottom="1px solid" borderColor="gray.100">
                  <Text fontWeight="700" fontSize="sm">Vehicle Activity Report ({vehicleData.length} deliveries)</Text>
                </Box>
                <Box overflowX="auto">
                  <Table size="sm">
                    <Thead>
                      <Tr>
                        <Th>Delivery No.</Th>
                        <Th>Date</Th>
                        <Th>Customer</Th>
                        <Th>Driver</Th>
                        <Th>Service</Th>
                        <Th>Qty (L)</Th>
                        <Th>Total</Th>
                        <Th>Received</Th>
                        <Th>Outstanding</Th>
                        <Th>Status</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {vehicleData.map(d => (
                        <Tr key={d.id} _hover={{ bg: 'blue.50' }}>
                          <Td fontWeight="600" fontSize="xs" color="blue.600">{d.delivery_number}</Td>
                          <Td fontSize="xs">{d.delivery_date}</Td>
                          <Td fontSize="xs" fontWeight="500">{d.full_name}</Td>
                          <Td fontSize="xs">{d.driver_name || '—'}</Td>
                          <Td fontSize="xs">{d.service_type}</Td>
                          <Td fontSize="xs">{(d.quantity_litres||0).toLocaleString()}</Td>
                          <Td fontSize="xs" fontWeight="600">{fmt(d.total_amount)}</Td>
                          <Td fontSize="xs" color="green.600">{fmt(d.cash_received)}</Td>
                          <Td fontSize="xs" color={d.outstanding_balance > 0 ? 'red.500' : 'gray.400'}>{fmt(d.outstanding_balance)}</Td>
                          <Td><Badge fontSize="9px" colorScheme={d.payment_status === 'Paid' ? 'green' : d.payment_status === 'Partial' ? 'orange' : 'red'}>{d.payment_status}</Badge></Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </Card>
            ) : (
              <EmptyState icon={MdDirectionsCar} title="No vehicle data" message="Select a date range and generate the report." />
            )}
          </TabPanel>

          {/* ── Outstanding Payments ────────────────────────────────────── */}
          <TabPanel p={0}>
            <Flex justify="flex-end" mb={4} gap={3}>
              <Button size="sm" colorScheme="blue" leftIcon={<Icon as={MdRefresh} />} onClick={loadOutstanding}>Load Report</Button>
              {outstanding.length > 0 && <Button size="sm" variant="outline" leftIcon={<Icon as={MdFileDownload} />} onClick={exportOutstandingCSV}>Export CSV</Button>}
            </Flex>

            {outLoading ? <LoadingState /> : outstanding.length > 0 ? (
              <>
                <Card mb={4}>
                  <HStack justify="space-between">
                    <VStack align="flex-start" spacing={0}>
                      <Text fontSize="xs" color="gray.500">Customers with outstanding balance</Text>
                      <Text fontSize="2xl" fontWeight="800" color="red.600">{outstanding.length} customers</Text>
                    </VStack>
                    <VStack align="flex-end" spacing={0}>
                      <Text fontSize="xs" color="gray.500">Total outstanding</Text>
                      <Text fontSize="2xl" fontWeight="800" color="red.600">{fmt(outstanding.reduce((s, c) => s + (c.total_outstanding || 0), 0))}</Text>
                    </VStack>
                  </HStack>
                </Card>

                <Card p={0}>
                  <Box overflowX="auto">
                    <Table size="sm">
                      <Thead>
                        <Tr>
                          <Th>#</Th>
                          <Th>Customer</Th>
                          <Th>Account</Th>
                          <Th>Phone</Th>
                          <Th>Area</Th>
                          <Th>Service</Th>
                          <Th>Deliveries</Th>
                          <Th>Outstanding</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {outstanding.map((c, i) => (
                          <Tr key={c.id} _hover={{ bg: 'red.50' }}>
                            <Td fontSize="xs" color="gray.400">{i + 1}</Td>
                            <Td fontSize="sm" fontWeight="600" color="gray.800">{c.full_name}</Td>
                            <Td fontSize="xs" fontFamily="mono" color="gray.500">{c.account_number}</Td>
                            <Td fontSize="xs" color="gray.600">{c.phone || '—'}</Td>
                            <Td fontSize="xs" color="gray.600">{c.area || '—'}</Td>
                            <Td fontSize="xs">{c.service_type}</Td>
                            <Td fontSize="xs" textAlign="center">{c.delivery_count}</Td>
                            <Td>
                              <Text fontSize="sm" fontWeight="800" color="red.600">{fmt(c.total_outstanding)}</Text>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                </Card>
              </>
            ) : (
              <EmptyState icon={MdWarning} title="No outstanding balances" message="Click 'Load Report' to check outstanding payments." action={loadOutstanding} actionLabel="Load Report" />
            )}
          </TabPanel>

          {/* ── Driver Activity Log ────────────────────────────────────── */}
          <TabPanel p={0}>
            <Card mb={4}>
              <Flex wrap="wrap" gap={3} align="flex-end">
                <Box>
                  <Text fontSize="xs" color="gray.500" mb={1}>Show records from</Text>
                  <input
                    type="date" value={driverDateFrom} onChange={e => setDriverDateFrom(e.target.value)}
                    style={{ height:'36px', padding:'0 8px', borderRadius:'8px', border:'1px solid #E2E8F0', fontSize:'14px' }}
                  />
                </Box>
                <Button size="sm" colorScheme="blue" leftIcon={<Icon as={MdRefresh} />} onClick={loadDriverLog}>Load Log</Button>
              </Flex>
            </Card>

            {driverLoading ? <LoadingState /> : driverLog.length > 0 ? (
              <Card p={0}>
                <Box overflowX="auto">
                  <Table size="sm" variant="simple">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>Date</Th>
                        <Th>Driver</Th>
                        <Th>Vehicle</Th>
                        <Th>Trips</Th>
                        <Th>Client</Th>
                        <Th>Destination</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {(() => {
                        let lastWeek = null;
                        return driverLog.map((log, idx) => {
                          const week = getWeekRange(log.delivery_date);
                          const showDivider = week !== lastWeek;
                          lastWeek = week;
                          
                          return (
                            <React.Fragment key={idx}>
                              {showDivider && (
                                <Tr bg="blue.50">
                                  <Td colSpan={6} py={2}>
                                    <HStack>
                                      <Icon as={MdCalendarToday} color="blue.500" boxSize={3} />
                                      <Text fontSize="xs" fontWeight="800" color="blue.700" textTransform="uppercase" letterSpacing="wider">
                                        {week}
                                      </Text>
                                    </HStack>
                                  </Td>
                                </Tr>
                              )}
                              <Tr _hover={{ bg: 'gray.50' }}>
                                <Td fontSize="xs">{log.delivery_date}</Td>
                                <Td fontSize="xs" fontWeight="bold">{log.driver_name || 'N/A'}</Td>
                                <Td fontSize="xs" fontFamily="mono">{log.vehicle_number || 'N/A'}</Td>
                                <Td fontSize="xs" fontWeight="bold" textAlign="center">{log.number_of_trips}</Td>
                                <Td fontSize="xs">{log.customer_name}</Td>
                                <Td fontSize="xs" color="gray.600" maxW="200px" isTruncated>{log.delivery_location}</Td>
                              </Tr>
                            </React.Fragment>
                          );
                        });
                      })()}
                    </Tbody>
                  </Table>
                </Box>
              </Card>
            ) : (
              <EmptyState icon={MdPerson} title="No activity data" message="Click 'Load Log' to view driver trips." />
            )}
          </TabPanel>

          {/* ── Audit Logs ──────────────────────────────────────────────── */}
          <TabPanel p={0}>
             <Flex justify="flex-end" mb={4}>
              <Button size="sm" colorScheme="blue" leftIcon={<Icon as={MdRefresh} />} onClick={loadAuditLogs}>Refresh Logs</Button>
            </Flex>
            {auditLoading ? <LoadingState /> : (
              <Card p={0}>
                <Box overflowX="auto">
                  <Table size="sm">
                    <Thead>
                      <Tr>
                        <Th>Timestamp</Th>
                        <Th>User</Th>
                        <Th>Action</Th>
                        <Th>Table</Th>
                        <Th>Details</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {auditLogs.map(log => (
                        <Tr key={log.id} fontSize="xs">
                          <Td color="gray.500">{log.timestamp}</Td>
                          <Td fontWeight="bold">{log.user_name}</Td>
                          <Td><Badge colorScheme={log.action === 'DELETE' ? 'red' : 'orange'}>{log.action}</Badge></Td>
                          <Td>{log.table_name}</Td>
                          <Td maxW="400px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap" title={log.details}>{log.details}</Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </Card>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Box>
  );
}
