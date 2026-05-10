import React from 'react';
import {
  Box, Flex, HStack, VStack, Text, Icon, Button, IconButton,
  Badge, Spinner, Center, Heading,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  AlertDialog, AlertDialogOverlay, AlertDialogContent,
  AlertDialogHeader, AlertDialogBody, AlertDialogFooter,
  Input, InputGroup, InputLeftElement, Select,
  useDisclosure,
} from '@chakra-ui/react';
import {
  MdAdd, MdWarning, MdInbox, MdSearch,
} from 'react-icons/md';

// ── Stat card ─────────────────────────────────────────────────────────────────
export function StatCard({ label, value, icon, color = 'blue', sub }) {
  const colors = {
    blue:   { bg: 'blue.50',   icon: 'blue.500' },
    green:  { bg: 'green.50',  icon: 'green.500' },
    orange: { bg: 'orange.50', icon: 'orange.500' },
    red:    { bg: 'red.50',    icon: 'red.500' },
    purple: { bg: 'purple.50', icon: 'purple.500' },
    teal:   { bg: 'teal.50',   icon: 'teal.500' },
    gray:   { bg: 'gray.50',   icon: 'gray.500' },
  };
  const c = colors[color] || colors.blue;

  return (
    <Box
      bg="white" borderRadius="16px" p={5}
      boxShadow="0 1px 3px rgba(0,0,0,0.08), 0 4px 6px rgba(0,0,0,0.04)"
      border="1px solid" borderColor="gray.100"
    >
      <Flex justify="space-between" align="flex-start">
        <Box>
          <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" letterSpacing="wide">
            {label}
          </Text>
          <Text fontSize="2xl" fontWeight="800" color="gray.800" mt={1} lineHeight="1">
            {value}
          </Text>
          {sub && <Text fontSize="xs" color="gray.400" mt={1}>{sub}</Text>}
        </Box>
        <Flex w={12} h={12} borderRadius="12px" bg={c.bg} align="center" justify="center" flexShrink={0}>
          <Icon as={icon} color={c.icon} boxSize={6} />
        </Flex>
      </Flex>
    </Box>
  );
}

// ── Page header ───────────────────────────────────────────────────────────────
export function PageHeader({ title, subtitle, action, actionLabel, actionIcon, extraActions }) {
  return (
    <Flex justify="space-between" align="flex-start" mb={6}>
      <Box>
        <Heading size="lg" color="gray.800" fontWeight="800">{title}</Heading>
        {subtitle && <Text fontSize="sm" color="gray.500" mt={0.5}>{subtitle}</Text>}
      </Box>
      <HStack spacing={2}>
        {extraActions}
        {action && (
          <Button
            leftIcon={actionIcon ? <Icon as={actionIcon} /> : <Icon as={MdAdd} />}
            colorScheme="blue"
            onClick={action}
            size="sm"
            fontWeight="700"
            h={9}
          >
            {actionLabel || 'Add New'}
          </Button>
        )}
      </HStack>
    </Flex>
  );
}

// ── Status badge ──────────────────────────────────────────────────────────────
const STATUS_COLORS = {
  Active: 'green', Suspended: 'orange', Blacklisted: 'red',
  'Under Service': 'orange', Inactive: 'gray',
  Available: 'green', 'On Delivery': 'blue', 'Off Duty': 'gray',
  Paid: 'green', Partial: 'orange', Unpaid: 'red',
  active: 'green', inactive: 'gray',
  admin: 'red', manager: 'orange', operator: 'blue',
};

export function StatusBadge({ status }) {
  const colorScheme = STATUS_COLORS[status] || 'gray';
  return (
    <Badge colorScheme={colorScheme} variant="subtle" px={2} py={0.5} borderRadius="6px" fontSize="xs" fontWeight="600">
      {status}
    </Badge>
  );
}

// ── Confirm dialog ────────────────────────────────────────────────────────────
export function ConfirmDialog({ isOpen, onClose, onConfirm, title, message, confirmLabel = 'Delete', isLoading = false }) {
  const cancelRef = React.useRef();
  return (
    <AlertDialog isOpen={isOpen} leastDestructiveRef={cancelRef} onClose={onClose} isCentered>
      <AlertDialogOverlay>
        <AlertDialogContent borderRadius="16px" mx={4}>
          <AlertDialogHeader fontSize="lg" fontWeight="700">
            <HStack>
              <Icon as={MdWarning} color="red.500" boxSize={5} />
              <Text>{title || 'Confirm Delete'}</Text>
            </HStack>
          </AlertDialogHeader>
          <AlertDialogBody color="gray.600">
            {message || 'Are you sure? This action cannot be undone.'}
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button ref={cancelRef} onClick={onClose} variant="outline" size="sm">Cancel</Button>
            <Button colorScheme="red" onClick={onConfirm} ml={3} size="sm" isLoading={isLoading}>{confirmLabel}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogOverlay>
    </AlertDialog>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────
export function EmptyState({ icon, title, message, action, actionLabel }) {
  return (
    <Center py={16} flexDirection="column">
      <Flex w={16} h={16} borderRadius="20px" bg="gray.100" align="center" justify="center" mb={4}>
        <Icon as={icon || MdInbox} color="gray.400" boxSize={8} />
      </Flex>
      <Text fontWeight="700" fontSize="md" color="gray.600" mb={1}>{title || 'No data found'}</Text>
      <Text fontSize="sm" color="gray.400" mb={4} textAlign="center" maxW="300px">
        {message || 'Get started by creating your first record.'}
      </Text>
      {action && (
        <Button size="sm" colorScheme="blue" leftIcon={<Icon as={MdAdd} />} onClick={action}>
          {actionLabel}
        </Button>
      )}
    </Center>
  );
}

// ── Loading spinner ───────────────────────────────────────────────────────────
export function LoadingState({ message = 'Loading...' }) {
  return (
    <Center py={16} flexDirection="column" gap={3}>
      <Spinner size="lg" color="blue.500" thickness="3px" />
      <Text fontSize="sm" color="gray.500">{message}</Text>
    </Center>
  );
}

// ── Card wrapper ──────────────────────────────────────────────────────────────
export function Card({ children, p = 5, ...props }) {
  return (
    <Box
      bg="white" borderRadius="16px" p={p}
      boxShadow="0 1px 3px rgba(0,0,0,0.08), 0 4px 6px rgba(0,0,0,0.04)"
      border="1px solid" borderColor="gray.100"
      {...props}
    >
      {children}
    </Box>
  );
}

// ── Search bar ────────────────────────────────────────────────────────────────
export function SearchBar({ value, onChange, placeholder = 'Search...', w = '280px' }) {
  return (
    <InputGroup w={w}>
      <InputLeftElement pointerEvents="none">
        <Icon as={MdSearch} color="gray.400" />
      </InputLeftElement>
      <Input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        bg="white" h={9} fontSize="sm" borderColor="gray.200"
        _focus={{ borderColor: 'blue.400', boxShadow: '0 0 0 1px #4299e1' }}
      />
    </InputGroup>
  );
}

// ── Select filter ─────────────────────────────────────────────────────────────
export function FilterSelect({ value, onChange, options, placeholder, w = '160px' }) {
  return (
    <Select
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      w={w} h={9} fontSize="sm"
      bg="white" borderColor="gray.200"
    >
      {options.map(o => (
        <option key={o.value || o} value={o.value || o}>{o.label || o}</option>
      ))}
    </Select>
  );
}

// ── Section heading ───────────────────────────────────────────────────────────
export function SectionTitle({ children, action }) {
  return (
    <Flex justify="space-between" align="center" mb={3}>
      <Text fontWeight="700" fontSize="sm" color="gray.700" textTransform="uppercase" letterSpacing="wide">
        {children}
      </Text>
      {action}
    </Flex>
  );
}
