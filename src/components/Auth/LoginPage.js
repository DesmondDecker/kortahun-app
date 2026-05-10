import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Flex, VStack, HStack, Text, Input, InputGroup, InputRightElement,
  Button, FormControl, FormLabel, FormErrorMessage, Alert, AlertIcon,
  Icon, IconButton, Image, Divider,
} from '@chakra-ui/react';
import { MdVisibility, MdVisibilityOff, MdWaterDrop, MdLock, MdEmail } from 'react-icons/md';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const [email,     setEmail]     = useState('admin@system.com');
  const [password,  setPassword]  = useState('admin123');
  const [showPw,    setShowPw]    = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState('');
  const { login } = useAuth();
  const navigate  = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) { 
      setError('Please enter email and password.'); 
      return; 
    }
    if (!window.api) {
      setError('Application still loading. Please try again in a moment.');
      return;
    }
    
    setLoading(true); 
    setError('');
    try {
      const result = await login(email, password);
      if (result.success) navigate('/dashboard');
      else setError(result.error || 'Login failed');
    } catch (err) {
      setError('Database connection error. Please restart the app.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Flex
      minH="100vh"
      bg="linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 40%, #3B82F6 100%)"
      align="center"
      justify="center"
      position="relative"
      overflow="hidden"
    >
      {/* Background decoration */}
      {[...Array(6)].map((_, i) => (
        <Box
          key={i}
          position="absolute"
          borderRadius="full"
          bg="rgba(255,255,255,0.04)"
          style={{
            width: `${100 + i * 80}px`,
            height: `${100 + i * 80}px`,
            top: `${10 + i * 12}%`,
            right: `${-2 + i * 3}%`,
          }}
        />
      ))}

      <Box
        bg="white"
        borderRadius="24px"
        boxShadow="0 25px 50px rgba(0,0,0,0.25)"
        overflow="hidden"
        w={{ base: '340px', md: '860px' }}
        display="flex"
        h={{ md: '540px' }}
      >
        {/* Left panel */}
        <Flex
          display={{ base: 'none', md: 'flex' }}
          flex={1}
          bg="linear-gradient(160deg, #1D4ED8 0%, #1E3A8A 100%)"
          align="center"
          justify="center"
          flexDirection="column"
          p={10}
        >
          <Box
            w={20} h={20} borderRadius="24px"
            bg="rgba(255,255,255,0.15)"
            display="flex" alignItems="center" justifyContent="center"
            mb={6}
            boxShadow="0 8px 32px rgba(0,0,0,0.2)"
          >
            <Icon as={MdWaterDrop} color="white" boxSize={10} />
          </Box>
          <Text color="white" fontSize="2xl" fontWeight="800" textAlign="center" mb={2}>
            Kortahun United
          </Text>
          <Text color="blue.200" fontSize="md" fontWeight="500" textAlign="center" mb={8}>
            Water Delivery & Sewage<br />Logistics Management
          </Text>
          <VStack spacing={3} w="full">
            {['Customer Management', 'Delivery Tracking', 'Cash Collection', 'Export & Reports'].map(f => (
              <HStack key={f} spacing={3} w="full">
                <Box w={2} h={2} borderRadius="full" bg="blue.300" flexShrink={0} />
                <Text color="blue.100" fontSize="sm">{f}</Text>
              </HStack>
            ))}
          </VStack>
          <Divider borderColor="rgba(255,255,255,0.15)" my={6} />
          <Text color="blue.200" fontSize="xs" textAlign="center">
            Fully offline · Local SQLite database<br />Auto document export · Print-ready
          </Text>
        </Flex>

        {/* Right panel - Login form */}
        <Flex flex={1} align="center" justify="center" p={10}>
          <VStack spacing={6} w="full" maxW="320px">
            <Box textAlign="center">
              <Flex justify="center" mb={3}>
                <Box
                  w={12} h={12} borderRadius="16px"
                  bg="blue.50"
                  display="flex" alignItems="center" justifyContent="center"
                >
                  <Icon as={MdWaterDrop} color="blue.600" boxSize={6} />
                </Box>
              </Flex>
              <Text fontSize="xl" fontWeight="800" color="gray.800">Welcome Back</Text>
              <Text fontSize="sm" color="gray.500" mt={1}>Sign in to your account</Text>
            </Box>

            {error && (
              <Alert status="error" borderRadius="10px" fontSize="sm">
                <AlertIcon />
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} style={{ width: '100%' }}>
              <VStack spacing={4}>
                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="600" color="gray.700">Email Address</FormLabel>
                  <InputGroup>
                    <Input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="admin@system.com"
                      pl={4}
                      h={11}
                    />
                  </InputGroup>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="600" color="gray.700">Password</FormLabel>
                  <InputGroup>
                    <Input
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      pr={10} h={11}
                    />
                    <InputRightElement h={11}>
                      <IconButton
                        variant="ghost" size="sm"
                        icon={<Icon as={showPw ? MdVisibilityOff : MdVisibility} />}
                        onClick={() => setShowPw(!showPw)}
                        aria-label="toggle password"
                      />
                    </InputRightElement>
                  </InputGroup>
                </FormControl>

                <Button
                  type="submit"
                  w="full" h={11}
                  colorScheme="blue"
                  isLoading={loading}
                  loadingText="Signing in..."
                  fontWeight="700"
                  fontSize="sm"
                  bg="blue.600"
                  _hover={{ bg: 'blue.700' }}
                >
                  Sign In
                </Button>
              </VStack>
            </form>

            <Box
              bg="blue.50" borderRadius="10px" p={3} w="full"
              borderLeft="3px solid" borderColor="blue.400"
            >
              <Text fontSize="xs" color="blue.700" fontWeight="600" mb={1}>Default Credentials</Text>
              <Text fontSize="xs" color="blue.600">Email: admin@system.com</Text>
              <Text fontSize="xs" color="blue.600">Password: admin123</Text>
            </Box>

            <Text fontSize="xs" color="gray.400" textAlign="center">
              © 2026 Kortahun United · Water Logistics v1.0
            </Text>
          </VStack>
        </Flex>
      </Box>
    </Flex>
  );
}
