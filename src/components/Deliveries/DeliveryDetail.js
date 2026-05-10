import React, { useEffect, useState } from 'react';
import {
  Box, Flex, HStack, VStack, Grid, GridItem, Text, Icon, Button, Badge, Divider,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  FormControl, FormLabel, Input, Select, Textarea,
  useDisclosure, useToast,
} from '@chakra-ui/react';
import {
  MdArrowBack, MdFolder, MdDescription, MdPictureAsPdf, MdTableChart,
  MdPayment, MdRefresh, MdLocalShipping, MdDirectionsCar, MdPerson,
  MdCalendarToday, MdLocationOn,
} from 'react-icons/md';
import { useNavigate, useParams } from 'react-router-dom';
import { StatusBadge, Card, LoadingState } from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Mobile Money'];
const STATUS_COLOR    = { Paid: 'green', Partial: 'orange', Unpaid: 'red' };

export default function DeliveryDetail() {
  const { id }     = useParams();
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [regen,   setRegen]   = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Cash', notes: '', received_by: '' });
  const [payLoading, setPayLoading] = useState(false);

  const navigate  = useNavigate();
  const toast     = useToast();
  const { fmt, settings } = useSettings();   // ← destructure both here, once
  const { user }  = useAuth();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const load = async () => {
    setLoading(true);
    const d = await window.api.getDeliveryById(Number(id));
    setData(d);
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);   // eslint-disable-line

  const regenerate = async () => {
    setRegen(true);
    const res = await window.api.regenerateFiles(Number(id));
    setRegen(false);
    if (res.success) {
      toast({ title: 'Files regenerated successfully', status: 'success', duration: 2500 });
      load();
    } else {
      toast({ title: res.error || 'Regeneration failed', status: 'error', duration: 3000 });
    }
  };

  const handlePayment = async () => {
    const amt = Number(payForm.amount);
    if (!amt || amt <= 0) {
      toast({ title: 'Enter a valid amount', status: 'warning', duration: 2000 });
      return;
    }
    setPayLoading(true);
    const result = await window.api.createPayment({
      customer_id:    data.customer_id,
      delivery_id:    data.id,
      amount_paid:    amt,
      payment_method: payForm.method,
      received_by:    payForm.received_by || user?.name || '',
      notes:          payForm.notes,
      payment_date:   new Date().toISOString().split('T')[0],
    });
    setPayLoading(false);
    if (result.success) {
      toast({ title: 'Payment recorded', status: 'success', duration: 2500 });
      onClose();
      setPayForm({ amount: '', method: 'Cash', notes: '', received_by: '' });
      load();
    } else {
      toast({ title: result.error || 'Failed to record payment', status: 'error', duration: 3000 });
    }
  };

  if (loading) return <LoadingState />;
  if (!data)   return <Box p={8}><Text color="red.500">Delivery not found.</Text></Box>;

  const statusColor = STATUS_COLOR[data.payment_status] || 'gray';

  return (
    <Box>
      {/* Topbar */}
      <HStack mb={5} justify="space-between">
        <Button variant="ghost" size="sm" leftIcon={<Icon as={MdArrowBack} />} onClick={() => navigate('/deliveries')}>
          Back to Deliveries
        </Button>
        <HStack>
          <Button size="sm" variant="outline" leftIcon={<Icon as={MdRefresh} />} isLoading={regen} onClick={regenerate}>
            Regenerate Files
          </Button>
          {data.outstanding_balance > 0 && (
            <Button size="sm" colorScheme="green" leftIcon={<Icon as={MdPayment} />} onClick={onOpen}>
              Record Payment
            </Button>
          )}
        </HStack>
      </HStack>

      {/* Header banner */}
      <Box
        bg={`${statusColor}.600`}
        borderRadius="16px" p={5} mb={5}
        position="relative" overflow="hidden"
      >
        <Box position="absolute" top="-20px" right="-20px" w="120px" h="120px" borderRadius="full" bg="rgba(255,255,255,0.08)" />
        <Flex justify="space-between" align="center">
          <HStack spacing={4}>
            <Flex w={12} h={12} borderRadius="14px" bg="rgba(255,255,255,0.2)" align="center" justify="center">
              <Icon as={MdLocalShipping} color="white" boxSize={6} />
            </Flex>
            <Box>
              <Text color="rgba(255,255,255,0.7)" fontSize="xs" fontWeight="600">Delivery Number</Text>
              <Text color="white" fontSize="2xl" fontWeight="800" fontFamily="mono">{data.delivery_number}</Text>
            </Box>
          </HStack>
          <VStack align="flex-end" spacing={1}>
            <Badge bg="rgba(255,255,255,0.2)" color="white" px={3} py={1} borderRadius="8px" fontSize="sm" fontWeight="700">
              {data.payment_status}
            </Badge>
            <Text color="rgba(255,255,255,0.7)" fontSize="xs">{data.delivery_date}</Text>
          </VStack>
        </Flex>
      </Box>

      {/* Customer + Logistics */}
      <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={5} mb={5}>
        <Card>
          <Text fontWeight="700" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide" mb={3}>
            Customer
          </Text>
          <VStack align="stretch" spacing={2}>
            <DetailRow label="Name"              value={data.full_name}         bold />
            <DetailRow label="Account Number"    value={data.account_number}    mono />
            <DetailRow label="Phone"             value={data.customer_phone || '—'} />
            <DetailRow label="Address"           value={data.customer_address || '—'} />
            <DetailRow label="Delivery Location" value={data.delivery_location || '—'} />
          </VStack>
        </Card>

        <Card>
          <Text fontWeight="700" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide" mb={3}>
            Logistics
          </Text>
          <VStack align="stretch" spacing={2}>
            <DetailRow label="Vehicle"     value={data.vehicle_number || '—'} />
            <DetailRow label="Driver"      value={data.driver_name || '—'} />
            <DetailRow label="Driver Phone" value={data.driver_phone || '—'} />
            <DetailRow label="Date"        value={data.delivery_date} />
            <DetailRow label="Notes"       value={data.notes || '—'} />
          </VStack>
        </Card>
      </Grid>

      {/* Financial summary */}
      <Card mb={5}>
        <Text fontWeight="700" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide" mb={4}>
          Financial Summary
        </Text>
        <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={5}>
          <Grid templateColumns="repeat(2,1fr)" gap={3}>
            <FinRow label="Service Type"  value={data.service_type} />
            <FinRow label="Quantity"      value={`${(data.quantity_litres || 0).toLocaleString()} L`} />
            <FinRow label="Unit Price"    value={fmt(data.unit_price)} />
            <FinRow label="Total Amount"  value={fmt(data.total_amount)} highlight />
            <FinRow label="Cash Received" value={fmt(data.cash_received)} color="green" />
            <FinRow label="Outstanding"   value={fmt(data.outstanding_balance)} color={data.outstanding_balance > 0 ? 'red' : 'green'} />
          </Grid>
          <Flex
            align="center" justify="center" flexDirection="column"
            bg={`${statusColor}.50`} borderRadius="12px" p={6}
          >
            <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>Payment Status</Text>
            <Text fontSize="4xl" fontWeight="900" color={`${statusColor}.500`}>
              {data.payment_status}
            </Text>
            {data.outstanding_balance > 0 && (
              <Button mt={3} size="sm" colorScheme="green" leftIcon={<Icon as={MdPayment} />} onClick={onOpen}>
                Record Payment
              </Button>
            )}
          </Flex>
        </Grid>
      </Card>

      {/* Export files */}
      <Card>
        <Text fontWeight="700" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide" mb={4}>
          Export Files
        </Text>
        <Grid templateColumns="repeat(2,1fr)" gap={3}>
          <ExportCard
            icon={MdDescription} label="Delivery Note" sub=".docx Word document" color="blue"
            onOpen={() => data.export_folder && window.api.openFolder(data.export_folder + '/DeliveryNotes')}
          />
          <ExportCard
            icon={MdPictureAsPdf} label="Invoice / Bill" sub=".pdf document" color="red"
            onOpen={() => data.export_folder && window.api.openFolder(data.export_folder + '/Bills')}
          />
          <ExportCard
            icon={MdTableChart} label="CSV Export" sub="Spreadsheet data" color="green"
            onOpen={() => data.export_folder && window.api.openFolder(data.export_folder + '/CSV')}
          />
          <ExportCard
            icon={MdFolder} label="All Files" sub="Open export folder" color="purple"
            onOpen={() => data.export_folder && window.api.openFolder(data.export_folder)}
          />
        </Grid>
        {data.export_folder && (
          <Box mt={3} p={2} bg="gray.50" borderRadius="8px">
            <Text fontSize="xs" color="gray.400" fontFamily="mono" noOfLines={1}>{data.export_folder}</Text>
          </Box>
        )}
      </Card>

      {/* Record Payment Modal */}
      <Modal isOpen={isOpen} onClose={onClose} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" mx={4}>
          <ModalHeader>Record Payment</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <Box w="full" bg="orange.50" p={3} borderRadius="10px">
                <Text fontSize="xs" color="orange.600" fontWeight="600">Outstanding Balance</Text>
                <Text fontSize="xl" fontWeight="800" color="orange.600">{fmt(data.outstanding_balance)}</Text>
              </Box>

              <FormControl isRequired>
                <FormLabel fontSize="sm">Amount Paid ({settings.currency || 'SLE'})</FormLabel>
                <Input
                  type="number"
                  value={payForm.amount}
                  onChange={e => setPayForm(p => ({ ...p, amount: e.target.value }))}
                  placeholder={`Max: ${data.outstanding_balance}`}
                  max={data.outstanding_balance}
                  min={1}
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Payment Method</FormLabel>
                <Select value={payForm.method} onChange={e => setPayForm(p => ({ ...p, method: e.target.value }))}>
                  {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Received By</FormLabel>
                <Input
                  value={payForm.received_by || user?.name || ''}
                  onChange={e => setPayForm(p => ({ ...p, received_by: e.target.value }))}
                  placeholder="Staff name"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Notes</FormLabel>
                <Textarea
                  value={payForm.notes}
                  onChange={e => setPayForm(p => ({ ...p, notes: e.target.value }))}
                  rows={2}
                  placeholder="Optional notes..."
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" mr={3} onClick={onClose} size="sm">Cancel</Button>
            <Button colorScheme="green" onClick={handlePayment} isLoading={payLoading} size="sm">
              Record Payment
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────
function DetailRow({ label, value, bold, mono }) {
  return (
    <Flex justify="space-between" align="flex-start">
      <Text fontSize="xs" color="gray.400" fontWeight="600" minW="130px">{label}</Text>
      <Text
        fontSize="sm" fontWeight={bold ? '700' : '500'} color="gray.700"
        textAlign="right" fontFamily={mono ? 'mono' : 'body'}
        maxW="200px" wordBreak="break-all"
      >
        {value}
      </Text>
    </Flex>
  );
}

function FinRow({ label, value, highlight, color }) {
  return (
    <Box bg={highlight ? 'blue.50' : 'gray.50'} borderRadius="10px" p={3}>
      <Text fontSize="xs" color="gray.400" fontWeight="600">{label}</Text>
      <Text
        fontSize="sm" fontWeight="700" mt={0.5}
        color={
          color === 'green' ? 'green.600' :
          color === 'red'   ? 'red.500' :
          highlight         ? 'blue.700' : 'gray.800'
        }
      >
        {value}
      </Text>
    </Box>
  );
}

function ExportCard({ icon, label, sub, color, onOpen }) {
  return (
    <HStack
      p={3} bg={`${color}.50`} borderRadius="10px" spacing={3}
      cursor="pointer" onClick={onOpen}
      _hover={{ bg: `${color}.100`, transform: 'translateY(-1px)' }}
      transition="all 0.15s"
      border="1px solid" borderColor={`${color}.100`}
    >
      <Flex w={9} h={9} borderRadius="10px" bg={`${color}.100`} align="center" justify="center">
        <Icon as={icon} color={`${color}.600`} boxSize={5} />
      </Flex>
      <Box>
        <Text fontSize="sm" fontWeight="600" color={`${color}.700`}>{label}</Text>
        <Text fontSize="xs" color={`${color}.500`}>{sub}</Text>
      </Box>
    </HStack>
  );
}
