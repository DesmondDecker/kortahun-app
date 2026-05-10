import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Flex, HStack, VStack, Text, Icon, Button, Badge, Grid, GridItem,
  Table, Thead, Tbody, Tr, Th, Td,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  FormControl, FormLabel, Input, Select, Textarea,
  useDisclosure, useToast,
} from '@chakra-ui/react';
import { MdAdd, MdEdit, MdDelete, MdDirectionsCar, MdBuild } from 'react-icons/md';
import { PageHeader, StatusBadge, SearchBar, FilterSelect, ConfirmDialog, EmptyState, LoadingState, Card, StatCard } from '../Layout/SharedComponents';

const EMPTY_FORM = { vehicle_number: '', vehicle_type: 'Water Tanker', capacity_litres: 5000, fuel_type: 'Diesel', assigned_driver_id: '', status: 'Active', notes: '' };
const VEHICLE_TYPES  = ['Water Tanker', 'Sewage Truck', 'Mini Tanker', 'Flatbed', 'Other'];
const FUEL_TYPES     = ['Diesel', 'Petrol', 'CNG', 'Electric'];
const VEHICLE_STATUS = ['Active', 'Inactive', 'Under Service'];

function VehicleForm({ form, setForm, errors, onSubmit, onClose, loading, isEdit, drivers }) {
  const hc = (f, v) => setForm(p => ({ ...p, [f]: v }));
  return (
    <>
      <ModalHeader>{isEdit ? 'Edit Vehicle' : 'Add Vehicle'}</ModalHeader>
      <ModalCloseButton />
      <ModalBody>
        <Grid templateColumns="repeat(2, 1fr)" gap={4}>
          <FormControl isRequired isInvalid={!!errors.vehicle_number}>
            <FormLabel fontSize="sm">Vehicle Number / Plate</FormLabel>
            <Input value={form.vehicle_number} onChange={e => hc('vehicle_number', e.target.value)} placeholder="e.g. SL-2024-A" />
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Vehicle Type</FormLabel>
            <Select value={form.vehicle_type} onChange={e => hc('vehicle_type', e.target.value)}>
              {VEHICLE_TYPES.map(t => <option key={t}>{t}</option>)}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Capacity (Litres)</FormLabel>
            <Input type="number" value={form.capacity_litres} onChange={e => hc('capacity_litres', Number(e.target.value))} />
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Fuel Type</FormLabel>
            <Select value={form.fuel_type} onChange={e => hc('fuel_type', e.target.value)}>
              {FUEL_TYPES.map(t => <option key={t}>{t}</option>)}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Assigned Driver</FormLabel>
            <Select value={form.assigned_driver_id || ''} onChange={e => hc('assigned_driver_id', e.target.value || null)}>
              <option value="">— No Driver —</option>
              {drivers.map(d => <option key={d.id} value={d.id}>{d.full_name}</option>)}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Status</FormLabel>
            <Select value={form.status} onChange={e => hc('status', e.target.value)}>
              {VEHICLE_STATUS.map(s => <option key={s}>{s}</option>)}
            </Select>
          </FormControl>
          <GridItem colSpan={2}>
            <FormControl>
              <FormLabel fontSize="sm">Notes</FormLabel>
              <Textarea value={form.notes} onChange={e => hc('notes', e.target.value)} rows={2} placeholder="Optional notes..." />
            </FormControl>
          </GridItem>
        </Grid>
      </ModalBody>
      <ModalFooter>
        <Button variant="outline" mr={3} onClick={onClose} size="sm">Cancel</Button>
        <Button colorScheme="blue" onClick={onSubmit} isLoading={loading} size="sm">{isEdit ? 'Save Changes' : 'Add Vehicle'}</Button>
      </ModalFooter>
    </>
  );
}

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState([]);
  const [drivers,  setDrivers]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [form,     setForm]     = useState(EMPTY_FORM);
  const [errors,   setErrors]   = useState({});
  const [editing,  setEditing]  = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [saving,   setSaving]   = useState(false);
  const [search,   setSearch]   = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isDelOpen, onOpen: onDelOpen, onClose: onDelClose } = useDisclosure();
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    const [v, d] = await Promise.all([
      window.api.getVehicles({ search, status: filterStatus }),
      window.api.getDrivers({}),
    ]);
    setVehicles(v || []);
    setDrivers(d || []);
    setLoading(false);
  }, [search, filterStatus]);

  useEffect(() => { load(); }, [load]);

  const validate = () => {
    const e = {};
    if (!form.vehicle_number?.trim()) e.vehicle_number = 'Vehicle number required';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const openAdd  = () => { setEditing(null); setForm(EMPTY_FORM); setErrors({}); onOpen(); };
  const openEdit = (v, ev) => { ev.stopPropagation(); setEditing(v); setForm({ ...v, assigned_driver_id: v.assigned_driver_id || '' }); setErrors({}); onOpen(); };
  const openDel  = (v, ev) => { ev.stopPropagation(); setDeleting(v); onDelOpen(); };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    const result = editing
      ? await window.api.updateVehicle({ id: editing.id, ...form })
      : await window.api.createVehicle(form);
    setSaving(false);
    if (result.success) { toast({ title: editing ? 'Vehicle updated' : 'Vehicle added', status: 'success', duration: 3000 }); onClose(); load(); }
    else toast({ title: result.error || 'Failed', status: 'error', duration: 3000 });
  };

  const handleDelete = async () => {
    await window.api.deleteVehicle(deleting.id);
    toast({ title: 'Vehicle deleted', status: 'info', duration: 2000 });
    onDelClose(); load();
  };

  const active      = vehicles.filter(v => v.status === 'Active').length;
  const underService = vehicles.filter(v => v.status === 'Under Service').length;
  const inactive    = vehicles.filter(v => v.status === 'Inactive').length;

  return (
    <Box>
      <PageHeader title="Vehicles" subtitle={`${vehicles.length} vehicles in fleet`} action={openAdd} actionLabel="Add Vehicle" actionIcon={MdAdd} />

      {/* Stats */}
      <Grid templateColumns="repeat(3, 1fr)" gap={4} mb={5}>
        <StatCard label="Active" value={active} icon={MdDirectionsCar} color="green" />
        <StatCard label="Under Service" value={underService} icon={MdBuild} color="orange" />
        <StatCard label="Inactive" value={inactive} icon={MdDirectionsCar} color="red" />
      </Grid>

      {/* Filters */}
      <Card mb={5}>
        <HStack spacing={3}>
          <SearchBar value={search} onChange={setSearch} placeholder="Search vehicle number or type..." w="260px" />
          <FilterSelect value={filterStatus} onChange={setFilterStatus} placeholder="All Statuses" options={VEHICLE_STATUS} />
          {(search || filterStatus) && <Button size="sm" variant="ghost" onClick={() => { setSearch(''); setFilterStatus(''); }}>Clear</Button>}
        </HStack>
      </Card>

      {/* Table */}
      <Card p={0}>
        {loading ? <LoadingState /> : vehicles.length === 0 ? (
          <EmptyState icon={MdDirectionsCar} title="No vehicles found" message="Add your first vehicle to the fleet." action={openAdd} actionLabel="Add Vehicle" />
        ) : (
          <Box overflowX="auto">
            <Table variant="simple">
              <Thead>
                <Tr>
                  <Th>Vehicle Number</Th>
                  <Th>Type</Th>
                  <Th>Capacity</Th>
                  <Th>Fuel</Th>
                  <Th>Assigned Driver</Th>
                  <Th>Status</Th>
                  <Th>Notes</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {vehicles.map(v => (
                  <Tr key={v.id} _hover={{ bg: 'blue.50' }}>
                    <Td>
                      <HStack>
                        <Flex w={8} h={8} borderRadius="8px" bg="blue.100" align="center" justify="center">
                          <Icon as={MdDirectionsCar} color="blue.600" boxSize={4} />
                        </Flex>
                        <Text fontWeight="700" fontSize="sm" color="blue.700">{v.vehicle_number}</Text>
                      </HStack>
                    </Td>
                    <Td fontSize="sm">{v.vehicle_type}</Td>
                    <Td fontSize="sm">{v.capacity_litres?.toLocaleString()} L</Td>
                    <Td fontSize="sm">{v.fuel_type}</Td>
                    <Td fontSize="sm" color="gray.600">{v.driver_name || <Text color="gray.300">—</Text>}</Td>
                    <Td><StatusBadge status={v.status} /></Td>
                    <Td fontSize="xs" color="gray.500" maxW="150px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">{v.notes || '—'}</Td>
                    <Td>
                      <HStack spacing={1}>
                        <Button size="xs" variant="ghost" colorScheme="orange" onClick={e => openEdit(v, e)}><Icon as={MdEdit} /></Button>
                        <Button size="xs" variant="ghost" colorScheme="red" onClick={e => openDel(v, e)}><Icon as={MdDelete} /></Button>
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
      </Card>

      <Modal isOpen={isOpen} onClose={onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" mx={4}>
          <VehicleForm form={form} setForm={setForm} errors={errors} onSubmit={handleSave} onClose={onClose} loading={saving} isEdit={!!editing} drivers={drivers} />
        </ModalContent>
      </Modal>

      <ConfirmDialog isOpen={isDelOpen} onClose={onDelClose} onConfirm={handleDelete} title="Delete Vehicle" message={`Delete vehicle ${deleting?.vehicle_number}?`} />
    </Box>
  );
}
