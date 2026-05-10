import React, { useState, useEffect } from 'react';
import {
  Box, Flex, HStack, VStack, Grid, GridItem, Text, Icon, Button, Badge,
  FormControl, FormLabel, FormErrorMessage, Input, Select, Textarea, Divider,
  Alert, AlertIcon, Spinner, useToast,
} from '@chakra-ui/react';
import {
  MdArrowBack, MdLocalShipping, MdFolder, MdPictureAsPdf, MdDescription,
  MdTableChart, MdCheckCircle, MdWarning,
} from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import { Card, SectionTitle } from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';

const SERVICE_TYPES    = ['Water Supply', 'Sewage Disposal'];
const PAYMENT_METHODS  = ['Cash', 'Bank Transfer', 'Mobile Money'];

export default function NewDelivery() {
  const [form, setForm] = useState({
    customer_id: '', vehicle_id: '', driver_id: '',
    service_type: 'Water Supply', quantity_litres: '',
    number_of_trips: '1', unit_price: '', cash_received: '0',
    delivery_location: '', notes: '',
    delivery_date: new Date().toISOString().split('T')[0],
    payment_method: 'Cash',
  });
  const [errors,    setErrors]    = useState({});
  const [customers, setCustomers] = useState([]);
  const [vehicles,  setVehicles]  = useState([]);
  const [drivers,   setDrivers]   = useState([]);
  const [saving,    setSaving]    = useState(false);
  const [result,    setResult]    = useState(null);
  const navigate    = useNavigate();
  const toast       = useToast();
  const { settings, fmt } = useSettings();
  const { user }    = useAuth();

  useEffect(() => {
    Promise.all([
      window.api.getCustomers({ status: 'Active' }),
      window.api.getVehicles({ status: 'Active' }),
      window.api.getDrivers({}),
    ]).then(([c, v, d]) => {
      setCustomers(c || []);
      setVehicles(v || []);
      setDrivers(d || []);
    });
  }, []);

  // Auto-fill unit price from settings when service type changes
  useEffect(() => {
    if (form.service_type === 'Water Supply')   setForm(p => ({ ...p, unit_price: settings.water_unit_price || '' }));
    if (form.service_type === 'Sewage Disposal') setForm(p => ({ ...p, unit_price: settings.sewage_unit_price || '' }));
  }, [form.service_type, settings]);

  // Auto-fill location from selected customer
  const handleCustomerChange = (customerId) => {
    const customer = customers.find(c => String(c.id) === String(customerId));
    setForm(p => ({
      ...p,
      customer_id: customerId,
      delivery_location: customer?.address || p.delivery_location,
    }));
  };

  // Auto-fill driver from selected vehicle
  const handleVehicleChange = (vehicleId) => {
    const vehicle = vehicles.find(v => String(v.id) === String(vehicleId));
    setForm(p => ({
      ...p,
      vehicle_id: vehicleId,
      driver_id: vehicle?.assigned_driver_id ? String(vehicle.assigned_driver_id) : p.driver_id,
    }));
  };

  const hc = (f, v) => setForm(p => ({ ...p, [f]: v }));

  // Computed values
  const qty      = parseFloat(form.quantity_litres) || 0;
  const trips    = parseInt(form.number_of_trips) || 1;
  const price    = parseFloat(form.unit_price) || 0;
  const total    = Math.round((price * trips) * 100) / 100; // Unit Price * Trips
  const received = parseFloat(form.cash_received) || 0;
  const outstanding = Math.max(0, total - received);
  const payStatus   = outstanding <= 0 ? 'Paid' : received > 0 ? 'Partial' : 'Unpaid';

  const validate = () => {
    const e = {};
    if (!form.customer_id)      e.customer_id      = 'Customer is required';
    if (!form.quantity_litres || qty <= 0) e.quantity_litres = 'Enter valid quantity';
    if (!form.unit_price || price <= 0)   e.unit_price      = 'Enter valid unit price';
    if (!form.delivery_date)    e.delivery_date    = 'Date is required';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    if (!window.api) {
      toast({ title: 'System loading', description: 'Please wait a moment...', status: 'warning' });
      return;
    }
    setSaving(true);
    try {
      const res = await window.api.createDelivery({
        ...form,
        customer_id:      Number(form.customer_id),
        vehicle_id:       form.vehicle_id  ? Number(form.vehicle_id)  : null,
        driver_id:        form.driver_id   ? Number(form.driver_id)   : null,
        quantity_litres:  qty,
        number_of_trips:  Number(form.number_of_trips) || 1,
        unit_price:       price,
        cash_received:    received,
        received_by:      user?.name || 'System',
      });
      if (res.success) {
        setResult(res);
        toast({ title: `Delivery ${res.delivery_number} created!`, description: 'Documents generated successfully.', status: 'success', duration: 4000 });
      } else {
        toast({ title: 'Failed to create delivery', description: res.error, status: 'error', duration: 4000 });
      }
    } catch (err) {
      toast({ title: 'Error', description: err.message, status: 'error', duration: 4000 });
    }
    setSaving(false);
  };

  // ── Success screen ────────────────────────────────────────────────────────
  if (result) {
    const customer = customers.find(c => String(c.id) === String(form.customer_id));
    return (
      <Box>
        <HStack mb={6}>
          <Button variant="ghost" size="sm" leftIcon={<Icon as={MdArrowBack} />} onClick={() => navigate('/deliveries')}>Back to Deliveries</Button>
        </HStack>
        <Flex justify="center">
          <Card maxW="580px" w="full">
            <VStack spacing={5} align="center">
              <Flex w={16} h={16} borderRadius="20px" bg="green.100" align="center" justify="center">
                <Icon as={MdCheckCircle} color="green.500" boxSize={8} />
              </Flex>
              <Box textAlign="center">
                <Text fontWeight="800" fontSize="xl" color="gray.800">Delivery Created!</Text>
                <Text fontSize="sm" color="gray.500" mt={1}>All documents have been generated and saved</Text>
              </Box>

              <Box w="full" bg="blue.50" borderRadius="12px" p={4}>
                <Grid templateColumns="1fr 1fr" gap={3}>
                  <ResultRow label="Delivery No." value={result.delivery_number} highlight />
                  <ResultRow label="Customer" value={customer?.full_name || ''} />
                  <ResultRow label="Account" value={customer?.account_number || ''} />
                  <ResultRow label="Total" value={fmt(total)} />
                  <ResultRow label="Trips" value={form.number_of_trips} />
                  <ResultRow label="Received" value={fmt(received)} />
                  <ResultRow label="Outstanding" value={fmt(outstanding)} color={outstanding > 0 ? 'red.600' : 'green.600'} />
                </Grid>
              </Box>

              <VStack spacing={2} w="full">
                <Text fontWeight="600" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide" alignSelf="flex-start">Generated Files</Text>
                <FileRow icon={MdDescription} label="Delivery Note (.docx)" path={result.docxPath} onOpen={() => window.api.openFile(result.docxPath)} />
                <FileRow icon={MdPictureAsPdf} label="Bill / Invoice (.pdf)" path={result.pdfPath} onOpen={() => window.api.openFile(result.pdfPath)} />
                <FileRow icon={MdTableChart} label="CSV Export" path={result.csvPath} onOpen={() => window.api.openFile(result.csvPath)} />
                <Button
                  w="full" size="sm" variant="outline" colorScheme="blue"
                  leftIcon={<Icon as={MdFolder} />}
                  onClick={() => window.api.openFolder(result.folderPath)}
                >
                  Open Export Folder
                </Button>
              </VStack>

              <HStack spacing={3} w="full" pt={2}>
                <Button flex={1} variant="outline" size="sm" onClick={() => navigate('/deliveries')}>View All Deliveries</Button>
                <Button flex={1} colorScheme="blue" size="sm" onClick={() => navigate(`/deliveries/${result.id}`)}>View This Delivery</Button>
                <Button flex={1} colorScheme="green" size="sm" onClick={() => { setForm({ customer_id: '', vehicle_id: '', driver_id: '', service_type: 'Water Supply', quantity_litres: '', unit_price: settings.water_unit_price || '', cash_received: '0', delivery_location: '', notes: '', delivery_date: new Date().toISOString().split('T')[0], payment_method: 'Cash' }); setResult(null); }}>
                  New Delivery
                </Button>
              </HStack>
            </VStack>
          </Card>
        </Flex>
      </Box>
    );
  }

  // ── Form ──────────────────────────────────────────────────────────────────
  return (
    <Box>
      <HStack mb={5}>
        <Button variant="ghost" size="sm" leftIcon={<Icon as={MdArrowBack} />} onClick={() => navigate('/deliveries')}>Back</Button>
      </HStack>

      <Flex justify="space-between" align="flex-start" mb={6}>
        <Box>
          <Text fontWeight="800" fontSize="xl" color="gray.800">Create New Delivery</Text>
          <Text fontSize="sm" color="gray.500">Fill in the details — documents will be generated automatically.</Text>
        </Box>
        <HStack spacing={2} px={3} py={1.5} bg="blue.50" borderRadius="10px">
          <Icon as={MdLocalShipping} color="blue.500" />
          <Text fontSize="xs" fontWeight="600" color="blue.700">Auto Document Export Enabled</Text>
        </HStack>
      </Flex>

      <Grid templateColumns={{ base: '1fr', lg: '1fr 340px' }} gap={5}>
        {/* Left: form */}
        <VStack spacing={5} align="stretch">
          {/* Customer & date */}
          <Card>
            <SectionTitle>Customer & Date</SectionTitle>
            <Grid templateColumns="repeat(2, 1fr)" gap={4}>
              <GridItem colSpan={2}>
                <FormControl isRequired isInvalid={!!errors.customer_id}>
                  <FormLabel fontSize="sm">Customer</FormLabel>
                  <Select value={form.customer_id} onChange={e => handleCustomerChange(e.target.value)} placeholder="— Select Customer —">
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>{c.full_name} — {c.account_number}</option>
                    ))}
                  </Select>
                  <FormErrorMessage>{errors.customer_id}</FormErrorMessage>
                </FormControl>
              </GridItem>

              {form.customer_id && (() => {
                const c = customers.find(cu => String(cu.id) === String(form.customer_id));
                return c ? (
                  <GridItem colSpan={2}>
                    <HStack bg="blue.50" p={3} borderRadius="10px" spacing={4}>
                      <Box>
                        <Text fontSize="xs" color="blue.600" fontWeight="600">Account: {c.account_number}</Text>
                        <Text fontSize="xs" color="blue.500">Phone: {c.phone} · Area: {c.area}</Text>
                      </Box>
                      {c.outstanding_balance > 0 && (
                        <HStack ml="auto" bg="orange.100" px={2} py={1} borderRadius="8px">
                          <Icon as={MdWarning} color="orange.500" boxSize={3} />
                          <Text fontSize="xs" color="orange.600" fontWeight="600">Outstanding: {fmt(c.outstanding_balance)}</Text>
                        </HStack>
                      )}
                    </HStack>
                  </GridItem>
                ) : null;
              })()}

              <FormControl isRequired isInvalid={!!errors.delivery_date}>
                <FormLabel fontSize="sm">Delivery Date</FormLabel>
                <Input type="date" value={form.delivery_date} onChange={e => hc('delivery_date', e.target.value)} />
                <FormErrorMessage>{errors.delivery_date}</FormErrorMessage>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Delivery Location</FormLabel>
                <Input value={form.delivery_location} onChange={e => hc('delivery_location', e.target.value)} placeholder="Delivery address" />
              </FormControl>
            </Grid>
          </Card>

          {/* Vehicle & driver */}
          <Card>
            <SectionTitle>Vehicle & Driver</SectionTitle>
            <Grid templateColumns="repeat(2, 1fr)" gap={4}>
              <FormControl>
                <FormLabel fontSize="sm">Vehicle</FormLabel>
                <Select value={form.vehicle_id} onChange={e => handleVehicleChange(e.target.value)} placeholder="— Select Vehicle —">
                  {vehicles.map(v => (
                    <option key={v.id} value={v.id}>{v.vehicle_number} ({v.vehicle_type} — {v.capacity_litres?.toLocaleString()}L)</option>
                  ))}
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm">Driver</FormLabel>
                <Select value={form.driver_id} onChange={e => hc('driver_id', e.target.value)} placeholder="— Select Driver —">
                  {drivers.map(d => (
                    <option key={d.id} value={d.id}>{d.full_name} — {d.status}</option>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Card>

          {/* Service details */}
          <Card>
            <SectionTitle>Service Details</SectionTitle>
            <Grid templateColumns="repeat(3, 1fr)" gap={4}>
              <GridItem colSpan={3}>
                <FormControl>
                  <FormLabel fontSize="sm">Service Type</FormLabel>
                  <HStack spacing={3}>
                    {SERVICE_TYPES.map(st => (
                      <Button
                        key={st}
                        size="sm" flex={1}
                        variant={form.service_type === st ? 'solid' : 'outline'}
                        colorScheme={form.service_type === st ? 'blue' : 'gray'}
                        onClick={() => hc('service_type', st)}
                      >
                        {st === 'Water Supply' ? '💧' : '🔵'} {st}
                      </Button>
                    ))}
                  </HStack>
                </FormControl>
              </GridItem>

              <FormControl isRequired isInvalid={!!errors.quantity_litres}>
                <FormLabel fontSize="sm">Quantity (Litres)</FormLabel>
                <Input type="number" value={form.quantity_litres} onChange={e => hc('quantity_litres', e.target.value)} placeholder="e.g. 5000" min={0} />
                <FormErrorMessage>{errors.quantity_litres}</FormErrorMessage>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">No. of Trips</FormLabel>
                <Input type="number" value={form.number_of_trips} onChange={e => hc('number_of_trips', e.target.value)} min={1} />
              </FormControl>

              <FormControl isRequired isInvalid={!!errors.unit_price}>
                <FormLabel fontSize="sm">Price per Trip ({settings.currency})</FormLabel>
                <Input type="number" step="0.01" value={form.unit_price} onChange={e => hc('unit_price', e.target.value)} placeholder="0.00" min={0} />
                <FormErrorMessage>{errors.unit_price}</FormErrorMessage>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Total Amount</FormLabel>
                <Box h={10} px={4} bg="blue.50" borderRadius="8px" display="flex" alignItems="center">
                  <Text fontWeight="700" color="blue.700">{fmt(total)}</Text>
                </Box>
              </FormControl>
            </Grid>
          </Card>

          {/* Payment */}
          <Card>
            <SectionTitle>Payment</SectionTitle>
            <Grid templateColumns="repeat(2, 1fr)" gap={4}>
              <FormControl>
                <FormLabel fontSize="sm">Cash Received ({settings.currency})</FormLabel>
                <Input type="number" step="0.01" value={form.cash_received} onChange={e => hc('cash_received', e.target.value)} min={0} max={total} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm">Payment Method</FormLabel>
                <Select value={form.payment_method} onChange={e => hc('payment_method', e.target.value)}>
                  {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
                </Select>
              </FormControl>
            </Grid>
          </Card>

          {/* Notes */}
          <Card>
            <SectionTitle>Notes</SectionTitle>
            <Textarea value={form.notes} onChange={e => hc('notes', e.target.value)} placeholder="Optional delivery notes..." rows={3} />
          </Card>
        </VStack>

        {/* Right: summary panel */}
        <VStack spacing={4} align="stretch">
          <Card bg="linear-gradient(160deg, #1D4ED8, #2563EB)" border="none">
            <Text color="blue.200" fontSize="xs" fontWeight="600" textTransform="uppercase" letterSpacing="wide" mb={3}>Order Summary</Text>
            <VStack spacing={3} align="stretch">
              <SummaryRow label="Quantity" value={qty > 0 ? `${qty.toLocaleString()} L` : '—'} light />
              <SummaryRow label="Unit Price" value={price > 0 ? fmt(price) : '—'} light />
              <SummaryRow label="Trips" value={trips} light /> {/* Display trips */}
              <SummaryRow label="Calculation" value={`${fmt(price)} × ${trips} trip(s)`} light />
              <Divider borderColor="rgba(255,255,255,0.2)" />
              <SummaryRow label="Total Amount" value={fmt(total)} large />
              <SummaryRow label="Cash Received" value={fmt(received)} light />
              <SummaryRow label="Outstanding" value={fmt(outstanding)} color={outstanding > 0 ? '#FCA5A5' : '#86EFAC'} />
              <Divider borderColor="rgba(255,255,255,0.2)" />
              <Flex justify="space-between" align="center">
                <Text color="blue.200" fontSize="xs">Payment Status</Text>
                <Badge
                  bg={payStatus === 'Paid' ? '#22C55E' : payStatus === 'Partial' ? '#F59E0B' : '#EF4444'}
                  color="white" px={2} py={0.5} borderRadius="6px" fontSize="xs" fontWeight="700"
                >
                  {payStatus}
                </Badge>
              </Flex>
            </VStack>
          </Card>

          <Card>
            <Text fontWeight="700" fontSize="xs" color="gray.600" textTransform="uppercase" letterSpacing="wide" mb={3}>Auto-Generated Files</Text>
            <VStack spacing={2} align="stretch">
              <HStack p={2} bg="blue.50" borderRadius="8px" spacing={3}>
                <Icon as={MdDescription} color="blue.500" />
                <Text fontSize="xs" color="blue.700" fontWeight="500">Delivery Note (.docx)</Text>
              </HStack>
              <HStack p={2} bg="red.50" borderRadius="8px" spacing={3}>
                <Icon as={MdPictureAsPdf} color="red.500" />
                <Text fontSize="xs" color="red.700" fontWeight="500">Invoice / Bill (.pdf)</Text>
              </HStack>
              <HStack p={2} bg="green.50" borderRadius="8px" spacing={3}>
                <Icon as={MdTableChart} color="green.500" />
                <Text fontSize="xs" color="green.700" fontWeight="500">CSV Export (.csv)</Text>
              </HStack>
              <HStack p={2} bg="purple.50" borderRadius="8px" spacing={3}>
                <Icon as={MdFolder} color="purple.500" />
                <Text fontSize="xs" color="purple.700" fontWeight="500">Customer export folder</Text>
              </HStack>
            </VStack>
          </Card>

          <Button
            colorScheme="blue" size="lg" w="full"
            isLoading={saving}
            loadingText="Creating delivery..."
            onClick={handleSubmit}
            leftIcon={<Icon as={MdLocalShipping} />}
            fontWeight="700"
            h={12}
          >
            Create Delivery
          </Button>

          <Button variant="outline" size="sm" w="full" onClick={() => navigate('/deliveries')}>
            Cancel
          </Button>
        </VStack>
      </Grid>
    </Box>
  );
}

function SummaryRow({ label, value, large, light, color }) {
  return (
    <Flex justify="space-between" align="center">
      <Text color={light ? 'blue.200' : 'white'} fontSize={large ? 'sm' : 'xs'} fontWeight={large ? '600' : '400'}>{label}</Text>
      <Text color={color || (large ? 'white' : 'blue.100')} fontSize={large ? 'xl' : 'sm'} fontWeight={large ? '800' : '600'}>{value}</Text>
    </Flex>
  );
}

function ResultRow({ label, value, highlight, color }) {
  return (
    <Box>
      <Text fontSize="10px" color="blue.400" fontWeight="600" textTransform="uppercase">{label}</Text>
      <Text fontSize="sm" fontWeight="700" color={color || (highlight ? 'blue.700' : 'gray.800')}>{value}</Text>
    </Box>
  );
}

function FileRow({ icon, label, path, onOpen }) {
  return (
    <HStack
      w="full" p={2.5} bg="gray.50" borderRadius="8px" spacing={3}
      cursor={path ? 'pointer' : 'default'}
      onClick={path ? onOpen : undefined}
      _hover={path ? { bg: 'blue.50' } : {}}
      border="1px solid" borderColor="gray.100"
    >
      <Icon as={icon} color={path ? 'blue.500' : 'gray.300'} boxSize={4} />
      <Text fontSize="xs" fontWeight="500" color={path ? 'gray.700' : 'gray.400'} flex={1}>{label}</Text>
      {path ? (
        <Badge colorScheme="green" fontSize="9px">Open</Badge>
      ) : (
        <Badge colorScheme="gray" fontSize="9px">Failed</Badge>
      )}
    </HStack>
  );
}
